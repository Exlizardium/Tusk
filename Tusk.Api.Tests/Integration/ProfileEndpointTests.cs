using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Web;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Dtos.Auth;
using Tusk.Api.Dtos.Profile;
using Tusk.Api.Models.Enums;
using Tusk.Api.Services.Implementations;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class ProfileEndpointTests : IDisposable
    {
        private const string NewPassword = "N3w-password!";
        private const string NewEmail = "new+address@test.local";
        private const string LinkStart = "https://tusk.test/confirm-new-email#";

        private readonly TuskApiFactory _factory = new();
        private readonly HttpClient _anonymous;

        public ProfileEndpointTests()
        {
            _anonymous = _factory.CreateClient();
        }

        public void Dispose() => _factory.Dispose();

        private Task<HttpResponseMessage> LoginAsync(string email, string password = ApiFactoryBase.Password) =>
            _anonymous.PostAsJsonAsync("/api/auth/login", new LoginDto { Email = email, Password = password });

        private static Task<HttpResponseMessage> ChangePasswordAsync(TestUser user, string current, string next = NewPassword) =>
            user.Client.PutAsJsonAsync("/api/profile/password", new { currentPassword = current, newPassword = next });

        private static Task<HttpResponseMessage> ChangeEmailAsync(TestUser user, string email = NewEmail, string password = ApiFactoryBase.Password) =>
            user.Client.PostAsJsonAsync("/api/profile/email", new { email, currentPassword = password });

        private async Task<ConfirmNewEmailDto> RequestLinkAsync(TestUser user, string email = NewEmail)
        {
            Assert.Equal(HttpStatusCode.NoContent, (await ChangeEmailAsync(user, email)).StatusCode);
            var message = await _factory.Emails.WaitForNextAsync();
            Assert.Equal(email, message.To);
            var link = message.Text.Split('\n').Select(line => line.Trim()).Single(line => line.StartsWith(LinkStart));
            var values = HttpUtility.ParseQueryString(link[LinkStart.Length..]);
            return new ConfirmNewEmailDto { UserId = values["userId"]!, Email = values["email"]!, Token = values["token"]! };
        }

        private static async Task AssertFieldErrorAsync(HttpResponseMessage response, string field, string message)
        {
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            var body = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(message, body.GetProperty("errors").GetProperty(field)[0].GetString());
        }

        [Theory]
        [InlineData("GET", "")]
        [InlineData("PUT", "/name")]
        [InlineData("PUT", "/appearance")]
        [InlineData("PUT", "/password")]
        [InlineData("POST", "/email")]
        public async Task Profile_Returns401_WhenLoggedOut(string method, string path)
        {
            var response = await _anonymous.SendAsync(new HttpRequestMessage(new HttpMethod(method), $"/api/profile{path}"));

            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }

        [Fact]
        public async Task UpdateName_ChangesOnlyTheCallersName_AndKeepsThemLoggedIn()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            var other = await _factory.LoginAsNewUserAsync("Customer");

            var response = await caller.Client.PutAsJsonAsync("/api/profile/name", new { firstName = " Žofie ", lastName = "Lee" });

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var saved = await caller.Client.GetFromJsonAsync<ProfileDto>("/api/profile");
            Assert.Equal(("Žofie", "Lee", caller.Email), (saved!.FirstName, saved.LastName, saved.Email));
            Assert.Equal("Customer", (await other.Client.GetFromJsonAsync<ProfileDto>("/api/profile"))!.FirstName);
        }

        [Theory]
        [InlineData("", "Lee", "FirstName", "Enter your first name.")]
        [InlineData("Ann", " ", "LastName", "Enter your last name.")]
        public async Task UpdateName_ExplainsAMissingName(string firstName, string lastName, string field, string message)
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");

            await AssertFieldErrorAsync(await caller.Client.PutAsJsonAsync("/api/profile/name", new { firstName, lastName }), field, message);
        }

        [Fact]
        public async Task Appearance_StartsAsCaveWallAndAutomatic_AndIsRememberedForTheCallerOnly()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            var other = await _factory.LoginAsNewUserAsync("Customer");

            var before = await caller.Client.GetFromJsonAsync<CurrentUserDto>("/api/auth/me");
            var response = await caller.Client.PutAsJsonAsync("/api/profile/appearance", new { colorTheme = 2, colorMode = 1 });

            Assert.Equal((ColorTheme.CaveWall, ColorMode.Automatic), (before!.ColorTheme, before.ColorMode));
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            var saved = await caller.Client.GetFromJsonAsync<CurrentUserDto>("/api/auth/me");
            Assert.Equal((ColorTheme.Pitfire, ColorMode.Light), (saved!.ColorTheme, saved.ColorMode));
            var untouched = await other.Client.GetFromJsonAsync<CurrentUserDto>("/api/auth/me");
            Assert.Equal((ColorTheme.CaveWall, ColorMode.Automatic), (untouched!.ColorTheme, untouched.ColorMode));
        }

        [Theory]
        [InlineData(null, 0, "ColorTheme", "Choose a color theme.")]
        [InlineData(9, 0, "ColorTheme", "Choose a color theme.")]
        [InlineData(0, null, "ColorMode", "Choose light, dark or automatic.")]
        [InlineData(0, 9, "ColorMode", "Choose light, dark or automatic.")]
        public async Task UpdateAppearance_RefusesAMissingOrUnknownChoice(int? colorTheme, int? colorMode, string field, string message)
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");

            var response = await caller.Client.PutAsJsonAsync("/api/profile/appearance", new { colorTheme, colorMode });

            await AssertFieldErrorAsync(response, field, message);
        }

        [Fact]
        public async Task ChangePassword_KeepsThisDeviceLoggedIn_AndLogsOutTheOthers()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");

            var response = await ChangePasswordAsync(caller, ApiFactoryBase.Password);

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Contains(response.Headers.GetValues("Set-Cookie"), cookie => cookie.StartsWith(SessionService.CookieName + "=ey"));
            Assert.Equal(HttpStatusCode.Unauthorized, (await caller.Client.GetAsync("/api/profile")).StatusCode);
            var session = await response.Content.ReadFromJsonAsync<AuthResponseDto>();
            caller.Client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session!.Token);
            Assert.Equal(HttpStatusCode.OK, (await caller.Client.GetAsync("/api/profile")).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync(caller.Email)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await LoginAsync(caller.Email, NewPassword)).StatusCode);
        }

        [Fact]
        public async Task ChangePassword_NeedsTheCurrentPassword_AndLocksAfterFiveGuesses()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");

            for (var attempt = 1; attempt <= 4; attempt++)
                await AssertFieldErrorAsync(await ChangePasswordAsync(caller, "Wr0ng-password!"), "CurrentPassword", "That password isn't right.");

            Assert.Equal(HttpStatusCode.Locked, (await ChangePasswordAsync(caller, "Wr0ng-password!")).StatusCode);
            Assert.Equal(HttpStatusCode.Locked, (await ChangePasswordAsync(caller, ApiFactoryBase.Password)).StatusCode);
        }

        [Fact]
        public async Task ChangePassword_ExplainsAWeakPassword()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");

            var response = await ChangePasswordAsync(caller, ApiFactoryBase.Password, "weak");

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Contains("PasswordTooShort", await response.Content.ReadAsStringAsync());
            Assert.Equal(HttpStatusCode.OK, (await caller.Client.GetAsync("/api/profile")).StatusCode);
        }

        [Fact]
        public async Task ChangeEmail_AppliesOnlyAfterOpeningTheLink_AndTellsTheOldAddress()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            var link = await RequestLinkAsync(caller);
            Assert.Equal(HttpStatusCode.OK, (await LoginAsync(caller.Email)).StatusCode);

            var response = await _anonymous.PostAsJsonAsync("/api/auth/confirm-new-email", link);

            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            Assert.False(response.Headers.Contains("Set-Cookie"));
            var notice = await _factory.Emails.WaitForNextAsync();
            Assert.Equal((caller.Email, "Your Tusk email was changed"), (notice.To, notice.Subject));
            Assert.Contains(NewEmail, notice.Text);
            Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync(caller.Email)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await LoginAsync(NewEmail)).StatusCode);
            var saved = await _factory.QueryAsync(db => db.Users.SingleAsync(user => user.Id == caller.Id));
            Assert.Equal((NewEmail, NewEmail.ToUpperInvariant()), (saved.UserName, saved.NormalizedUserName));
            Assert.Equal(HttpStatusCode.BadRequest, (await _anonymous.PostAsJsonAsync("/api/auth/confirm-new-email", link)).StatusCode);
        }

        [Fact]
        public async Task ChangeEmail_WorksWithSymbolsThatAreSpecialInLinks()
        {
            const string email = "o'neil+a&b=c#d%e@test.local";
            var caller = await _factory.LoginAsNewUserAsync("Customer");

            await _anonymous.PostAsJsonAsync("/api/auth/confirm-new-email", await RequestLinkAsync(caller, email));

            Assert.Equal(HttpStatusCode.OK, (await LoginAsync(email)).StatusCode);
        }

        [Fact]
        public async Task ConfirmNewEmail_KeepsTheBrowserLoggedIn_ButOnlyForTheSamePerson()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            var other = await _factory.LoginAsNewUserAsync("Customer");

            var asOther = await other.Client.PostAsJsonAsync("/api/auth/confirm-new-email", await RequestLinkAsync(other, "other@new.local"));
            await _factory.Emails.WaitForNextAsync();
            var link = await RequestLinkAsync(caller);
            var asSomeoneElse = await (await _factory.LoginAsNewUserAsync("Agent")).Client.PostAsJsonAsync("/api/auth/confirm-new-email", link);

            Assert.Contains(asOther.Headers.GetValues("Set-Cookie"), cookie => cookie.StartsWith(SessionService.CookieName + "=ey"));
            Assert.Equal(HttpStatusCode.NoContent, asSomeoneElse.StatusCode);
            Assert.False(asSomeoneElse.Headers.Contains("Set-Cookie"));
        }

        [Fact]
        public async Task ConfirmNewEmail_ChangesNothing_WhenTheLinkWasAltered()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            var link = await RequestLinkAsync(caller);
            link.Email = "someone@else.local";

            var response = await _anonymous.PostAsJsonAsync("/api/auth/confirm-new-email", link);

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            var saved = await _factory.QueryAsync(db => db.Users.SingleAsync());
            Assert.Equal((caller.Email, caller.Email), (saved.Email, saved.UserName));
        }

        [Fact]
        public async Task ConfirmNewEmail_ChangesNothing_WhenSomeoneTookTheAddressMeanwhile()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            var other = await _factory.LoginAsNewUserAsync("Customer");
            var link = await RequestLinkAsync(caller);
            await _factory.QueryAsync(db => db.Users.Where(user => user.Id == other.Id).ExecuteUpdateAsync(user => user
                .SetProperty(u => u.Email, NewEmail).SetProperty(u => u.UserName, NewEmail)
                .SetProperty(u => u.NormalizedEmail, NewEmail.ToUpperInvariant()).SetProperty(u => u.NormalizedUserName, NewEmail.ToUpperInvariant())));

            var response = await _anonymous.PostAsJsonAsync("/api/auth/confirm-new-email", link);

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await LoginAsync(caller.Email)).StatusCode);
        }

        [Fact]
        public async Task ChangeEmail_ExplainsWhatIsWrong_AndSendsNothing()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            var other = await _factory.AddUserAsync("Customer");

            await AssertFieldErrorAsync(await ChangeEmailAsync(caller, password: "Wr0ng-password!"), "CurrentPassword", "That password isn't right.");
            await AssertFieldErrorAsync(await ChangeEmailAsync(caller, caller.Email.ToUpperInvariant()), "Email", "This is already your email.");
            await AssertFieldErrorAsync(await ChangeEmailAsync(caller, other.Email!), "Email", "There's already an account with this email.");
            await AssertFieldErrorAsync(await ChangeEmailAsync(caller, "jürgen@test.local"), "Email", "Use an email without spaces, accents or unusual characters.");
            await AssertFieldErrorAsync(await ChangeEmailAsync(caller, "nonsense"), "Email", "That doesn't look like a valid email.");

            await RequestLinkAsync(caller);
            Assert.Equal(HttpStatusCode.TooManyRequests, (await ChangeEmailAsync(caller)).StatusCode);
            Assert.Equal(1, _factory.Emails.Attempts);
        }

        [Fact]
        public async Task ANewPassword_CancelsAnOpenEmailChange()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            var link = await RequestLinkAsync(caller);
            await ChangePasswordAsync(caller, ApiFactoryBase.Password);

            Assert.Equal(HttpStatusCode.BadRequest, (await _anonymous.PostAsJsonAsync("/api/auth/confirm-new-email", link)).StatusCode);
        }
    }
}
