using System.Net;
using System.Net.Http.Json;
using System.Web;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Dtos.Auth;
using Tusk.Api.Services.Interfaces;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class PasswordResetTests : IDisposable
    {
        private const string NewPassword = "N3w-password!";
        private const string LinkStart = "https://tusk.test/reset-password#";

        private readonly TuskApiFactory _factory = new();
        private readonly HttpClient _client;

        public PasswordResetTests()
        {
            _client = _factory.CreateClient();
        }

        public void Dispose() => _factory.Dispose();

        private Task<HttpResponseMessage> ForgotAsync(string email) =>
            _client.PostAsJsonAsync("/api/auth/forgot-password", new { email });

        private async Task<ResetPasswordDto> RequestLinkAsync(string email)
        {
            Assert.Equal(HttpStatusCode.NoContent, (await ForgotAsync(email)).StatusCode);
            EmailMessage message = await _factory.Emails.WaitForNextAsync();
            Assert.Equal(email, message.To);
            var link = message.Text.Split('\n').Select(line => line.Trim()).Single(line => line.StartsWith(LinkStart));
            var values = HttpUtility.ParseQueryString(link[LinkStart.Length..]);
            return new ResetPasswordDto { UserId = values["userId"]!, Token = values["token"]!, Password = NewPassword };
        }

        private Task<HttpResponseMessage> ResetAsync(ResetPasswordDto dto) =>
            _client.PostAsJsonAsync("/api/auth/reset-password", dto);

        private async Task<HttpStatusCode> LoginAsync(string email, string password) =>
            (await _client.PostAsJsonAsync("/api/auth/login", new LoginDto { Email = email, Password = password })).StatusCode;

        [Fact]
        public async Task Reset_ReplacesThePassword()
        {
            var user = await _factory.AddUserAsync("Customer");

            var response = await ResetAsync(await RequestLinkAsync(user.Email!));

            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, await LoginAsync(user.Email!, ApiFactoryBase.Password));
            Assert.Equal(HttpStatusCode.OK, await LoginAsync(user.Email!, NewPassword));
        }

        [Fact]
        public async Task Reset_LogsOutEveryDevice_ButNobodyElse()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            var other = await _factory.LoginAsNewUserAsync("Customer");
            Assert.Equal(HttpStatusCode.OK, (await caller.Client.GetAsync("/api/projects")).StatusCode);

            await ResetAsync(await RequestLinkAsync(caller.Email));

            Assert.Equal(HttpStatusCode.Unauthorized, (await caller.Client.GetAsync("/api/projects")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await other.Client.GetAsync("/api/projects")).StatusCode);
        }

        [Fact]
        public async Task Reset_AlsoConfirmsTheEmail()
        {
            var user = await _factory.AddUserAsync("Customer", emailConfirmed: false);

            await ResetAsync(await RequestLinkAsync(user.Email!));

            Assert.Equal(HttpStatusCode.OK, await LoginAsync(user.Email!, NewPassword));
        }

        [Fact]
        public async Task Reset_UnlocksTheAccount()
        {
            var user = await _factory.AddUserAsync("Customer");
            for (var attempt = 1; attempt <= 5; attempt++) await LoginAsync(user.Email!, "Wr0ng-password!");
            Assert.Equal(HttpStatusCode.Locked, await LoginAsync(user.Email!, ApiFactoryBase.Password));

            await ResetAsync(await RequestLinkAsync(user.Email!));

            Assert.Equal(HttpStatusCode.OK, await LoginAsync(user.Email!, NewPassword));
        }

        [Fact]
        public async Task TheLink_WorksOnlyOnce()
        {
            var user = await _factory.AddUserAsync("Customer");
            var link = await RequestLinkAsync(user.Email!);
            await ResetAsync(link);

            link.Password = "An0ther-password!";
            var again = await ResetAsync(link);

            Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);
            Assert.Equal("This link doesn't work anymore. Ask for a new one.", await again.Content.ReadAsStringAsync());
            Assert.Equal(HttpStatusCode.OK, await LoginAsync(user.Email!, NewPassword));
        }

        [Fact]
        public async Task AWeakPassword_IsExplained_AndTheLinkStillWorks()
        {
            var user = await _factory.AddUserAsync("Customer");
            var link = await RequestLinkAsync(user.Email!);
            link.Password = "weak";

            var refused = await ResetAsync(link);

            Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
            Assert.Contains("PasswordTooShort", await refused.Content.ReadAsStringAsync());
            link.Password = NewPassword;
            Assert.Equal(HttpStatusCode.NoContent, (await ResetAsync(link)).StatusCode);
        }

        [Fact]
        public async Task ABrokenLink_ChangesNothing()
        {
            var locked = await _factory.AddUserAsync("Customer", emailConfirmed: false);
            var other = await _factory.AddUserAsync("Customer");
            for (var attempt = 1; attempt <= 5; attempt++) await LoginAsync(locked.Email!, "Wr0ng-password!");
            var otherLink = await RequestLinkAsync(other.Email!);

            foreach (var (userId, token) in new[] { (locked.Id, "not a token"), (locked.Id, otherLink.Token), ("nobody", otherLink.Token) })
            {
                var response = await ResetAsync(new ResetPasswordDto { UserId = userId, Token = token, Password = NewPassword });
                Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            }

            var saved = await _factory.QueryAsync(db => db.Users.SingleAsync(user => user.Id == locked.Id));
            Assert.False(saved.EmailConfirmed);
            Assert.NotNull(saved.LockoutEnd);
            Assert.Equal(locked.PasswordHash, saved.PasswordHash);
        }

        [Fact]
        public async Task AConfirmationLink_CannotSetAPassword()
        {
            var user = await _factory.AddUserAsync("Customer", emailConfirmed: false);
            await _client.PostAsJsonAsync("/api/auth/resend-confirmation", new { email = user.Email });
            var text = (await _factory.Emails.WaitForNextAsync()).Text;
            var token = HttpUtility.UrlDecode(text.Split("token=")[1].Split('\n')[0].Trim());

            var response = await ResetAsync(new ResetPasswordDto { UserId = user.Id, Token = token, Password = NewPassword });

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        [Fact]
        public async Task Forgot_AnswersTheSame_WhetherOrNotTheAccountExists()
        {
            var user = await _factory.AddUserAsync("Customer");

            foreach (var email in new[] { "nobody@test.local", user.Email! })
            {
                Assert.Equal(HttpStatusCode.NoContent, (await ForgotAsync(email)).StatusCode);
                Assert.Equal(HttpStatusCode.TooManyRequests, (await ForgotAsync(email)).StatusCode);
            }

            Assert.Equal(user.Email, (await _factory.Emails.WaitForNextAsync()).To);
            Assert.Equal(1, _factory.Emails.Attempts);
        }

        [Fact]
        public async Task ANewRole_AppliesToSomeoneAlreadyLoggedIn()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            var person = await _factory.LoginAsNewUserAsync("Customer");
            Assert.Equal(HttpStatusCode.Forbidden, (await person.Client.GetAsync("/api/tickets")).StatusCode);

            await admin.Client.PutAsJsonAsync($"/api/admin/users/{person.Id}/role", new { role = 1 });
            Assert.Equal(HttpStatusCode.OK, (await person.Client.GetAsync("/api/tickets")).StatusCode);

            await admin.Client.PutAsJsonAsync($"/api/admin/users/{person.Id}/role", new { role = 0 });
            Assert.Equal(HttpStatusCode.Forbidden, (await person.Client.GetAsync("/api/tickets")).StatusCode);
        }
    }
}
