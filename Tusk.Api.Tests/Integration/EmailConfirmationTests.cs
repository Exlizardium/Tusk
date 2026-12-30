using System.Net;
using System.Net.Http.Json;
using System.Web;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Dtos.Auth;
using Tusk.Api.Services.Interfaces;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class EmailConfirmationTests : IDisposable
    {
        private const string Email = "jane@test.local";
        private const string LinkStart = "https://tusk.test/confirm-email#";

        private readonly TuskApiFactory _factory = new();
        private readonly HttpClient _client;

        public EmailConfirmationTests()
        {
            _client = _factory.CreateClient();
        }

        public void Dispose() => _factory.Dispose();

        private async Task<EmailMessage> RegisterAsync(string email = Email)
        {
            var response = await _client.PostAsJsonAsync("/api/auth/register",
                new RegisterDto { FirstName = "Jane", LastName = "Doe", Email = email, Password = ApiFactoryBase.Password });
            response.EnsureSuccessStatusCode();
            return await _factory.Emails.WaitForNextAsync();
        }

        private static ConfirmEmailDto ReadLink(EmailMessage message)
        {
            var link = message.Text.Split('\n').Select(line => line.Trim()).Single(line => line.StartsWith(LinkStart));
            var values = HttpUtility.ParseQueryString(link[LinkStart.Length..]);
            return new ConfirmEmailDto { UserId = values["userId"]!, Token = values["token"]! };
        }

        private Task<HttpResponseMessage> ConfirmAsync(ConfirmEmailDto link) =>
            _client.PostAsJsonAsync("/api/auth/confirm-email", link);

        private Task<HttpResponseMessage> ResendAsync(string email) =>
            _client.PostAsJsonAsync("/api/auth/resend-confirmation", new { email });

        private Task<HttpResponseMessage> LoginAsync(string password = ApiFactoryBase.Password) =>
            _client.PostAsJsonAsync("/api/auth/login", new LoginDto { Email = Email, Password = password });

        private Task<bool> IsConfirmedAsync(string email = Email) =>
            _factory.QueryAsync(db => db.Users.Where(user => user.Email == email).Select(user => user.EmailConfirmed).SingleAsync());

        [Fact]
        public async Task Login_WorksOnlyAfterOpeningTheLinkSentAtRegistration()
        {
            var message = await RegisterAsync();
            Assert.Equal(Email, message.To);

            var early = await LoginAsync();
            Assert.Equal(HttpStatusCode.Forbidden, early.StatusCode);
            Assert.Equal("Confirm your email before you log in.", await early.Content.ReadAsStringAsync());
            Assert.False(early.Headers.Contains("Set-Cookie"));

            Assert.Equal(HttpStatusCode.NoContent, (await ConfirmAsync(ReadLink(message))).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await LoginAsync()).StatusCode);
        }

        [Theory]
        [InlineData("o'neil@test.local")]
        [InlineData("a!#$%&'*+-/=?^_`{|}~z@test.local")]
        public async Task Register_AcceptsEverySymbolAnEmailCanHave(string email)
        {
            var message = await RegisterAsync(email);

            Assert.Equal(email, message.To);
            Assert.Equal(HttpStatusCode.NoContent, (await ConfirmAsync(ReadLink(message))).StatusCode);
        }

        [Theory]
        [InlineData("jürgen@test.local")]
        [InlineData("jane doe@test.local")]
        [InlineData("jane@test.local\r\nBcc: eve@test.local")]
        [InlineData("<jane@test.local>")]
        public async Task Register_ExplainsAnEmailItCannotAccept(string email)
        {
            var response = await _client.PostAsJsonAsync("/api/auth/register",
                new RegisterDto { FirstName = "Jane", LastName = "Doe", Email = email, Password = ApiFactoryBase.Password });

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Contains("Use an email without spaces, accents or unusual characters.", await response.Content.ReadAsStringAsync());
            Assert.False(await _factory.QueryAsync(db => db.Users.AnyAsync()));
        }

        [Fact]
        public async Task Login_WithAWrongPassword_DoesNotRevealThatTheEmailIsUnconfirmed()
        {
            await RegisterAsync();

            Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync("Wr0ng-password!")).StatusCode);
        }

        [Fact]
        public async Task OpeningTheLinkTwice_IsFine()
        {
            var link = ReadLink(await RegisterAsync());

            await ConfirmAsync(link);

            Assert.Equal(HttpStatusCode.NoContent, (await ConfirmAsync(link)).StatusCode);
        }

        [Fact]
        public async Task ConfirmEmail_Returns400_ForABrokenLink()
        {
            var link = ReadLink(await RegisterAsync());

            var brokenToken = await ConfirmAsync(new ConfirmEmailDto { UserId = link.UserId, Token = "not a token" });
            var unknownUser = await ConfirmAsync(new ConfirmEmailDto { UserId = "nobody", Token = link.Token });

            Assert.Equal(HttpStatusCode.BadRequest, brokenToken.StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest, unknownUser.StatusCode);
            Assert.Equal("This link doesn't work anymore. Log in to get a new one.", await brokenToken.Content.ReadAsStringAsync());
            Assert.False(await IsConfirmedAsync());
        }

        [Fact]
        public async Task ConfirmEmail_Returns400_ForAnotherPersonsToken()
        {
            var jane = ReadLink(await RegisterAsync());
            var bob = ReadLink(await RegisterAsync("bob@test.local"));

            var response = await ConfirmAsync(new ConfirmEmailDto { UserId = jane.UserId, Token = bob.Token });

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.False(await IsConfirmedAsync());
        }

        [Fact]
        public async Task Resend_SendsAWorkingLink_OncePerMinute()
        {
            var user = await _factory.AddUserAsync("Customer", emailConfirmed: false);

            Assert.Equal(HttpStatusCode.NoContent, (await ResendAsync(user.Email!)).StatusCode);
            var again = await ResendAsync(user.Email!.ToUpperInvariant());

            Assert.Equal(HttpStatusCode.TooManyRequests, again.StatusCode);
            var link = ReadLink(await _factory.Emails.WaitForNextAsync());
            Assert.Equal(HttpStatusCode.NoContent, (await ConfirmAsync(link)).StatusCode);
            Assert.True(await IsConfirmedAsync(user.Email!));
            Assert.Equal(1, _factory.Emails.Attempts);
        }

        [Fact]
        public async Task Resend_HasToWaitAMinute_AfterRegistering()
        {
            await RegisterAsync();

            Assert.Equal(HttpStatusCode.TooManyRequests, (await ResendAsync(Email)).StatusCode);
        }

        [Fact]
        public async Task Resend_AnswersTheSame_ButSendsNothing_ForUnknownAndConfirmedEmails()
        {
            var confirmed = await _factory.AddUserAsync("Customer");

            foreach (var email in new[] { confirmed.Email!, "nobody@test.local" })
            {
                Assert.Equal(HttpStatusCode.NoContent, (await ResendAsync(email)).StatusCode);
                Assert.Equal(HttpStatusCode.TooManyRequests, (await ResendAsync(email)).StatusCode);
            }

            var next = await RegisterAsync();
            Assert.Equal(Email, next.To);
            Assert.Equal(1, _factory.Emails.Attempts);
        }

        [Theory]
        [InlineData("")]
        [InlineData("tusk.example.com")]
        [InlineData("ftp://tusk.example.com")]
        public void Startup_Fails_WhenTheAppAddressIsWrong(string url)
        {
            var reason = StartupFailure.ReasonOf(_factory, builder => builder.UseSetting("App:Url", url));

            Assert.Contains("App:Url must be the address people open Tusk at", reason);
        }
    }
}
