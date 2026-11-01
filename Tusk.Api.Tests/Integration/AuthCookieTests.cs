using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Tusk.Api.Dtos.Admin;
using Tusk.Api.Dtos.Auth;
using Tusk.Api.Models.Enums;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class AuthCookieTests : IDisposable
    {
        private const string CookieName = "tusk_auth";
        private const string MeUrl = "/api/auth/me";

        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        private HttpClient CreateHttpsClient() =>
            _factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });

        private async Task<LoginDto> AddCredentialsAsync(string role = "Customer")
        {
            var user = await _factory.AddUserAsync(role);
            return new LoginDto { Email = user.Email!, Password = TuskApiFactory.Password };
        }

        private static string AuthCookieHeader(HttpResponseMessage response) =>
            Assert.Single(response.Headers.GetValues("Set-Cookie"), value => value.StartsWith($"{CookieName}="));

        [Fact]
        public async Task Login_SetsHttpOnlySecureStrictCookie()
        {
            var response = await CreateHttpsClient().PostAsJsonAsync("/api/auth/login", await AddCredentialsAsync());

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var cookie = AuthCookieHeader(response).ToLowerInvariant();
            Assert.Contains("httponly", cookie);
            Assert.Contains("secure", cookie);
            Assert.Contains("samesite=strict", cookie);
            Assert.Contains("path=/", cookie);
            Assert.Contains("expires=", cookie);
        }

        [Fact]
        public async Task Login_OmitsSecure_WhenConfiguredForPlainHttp()
        {
            var credentials = await AddCredentialsAsync();
            var client = _factory
                .WithWebHostBuilder(builder => builder.UseSetting("Jwt:SecureCookie", "false"))
                .CreateClient();

            var response = await client.PostAsJsonAsync("/api/auth/login", credentials);

            Assert.DoesNotContain("secure", AuthCookieHeader(response).ToLowerInvariant());
        }

        [Fact]
        public async Task Login_WithWrongPassword_SetsNoCookie()
        {
            var credentials = await AddCredentialsAsync();
            credentials.Password = "wrong";

            var response = await CreateHttpsClient().PostAsJsonAsync("/api/auth/login", credentials);

            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            Assert.False(response.Headers.Contains("Set-Cookie"));
        }

        [Fact]
        public async Task Cookie_AuthenticatesRequests_WithoutAuthorizationHeader()
        {
            var credentials = await AddCredentialsAsync();
            var client = CreateHttpsClient();
            await client.PostAsJsonAsync("/api/auth/login", credentials);

            var me = await client.GetFromJsonAsync<UserWithRoleDto>(MeUrl);

            Assert.Equal(credentials.Email, me!.Email);
        }

        [Fact]
        public async Task InvalidCookie_Returns401()
        {
            var request = new HttpRequestMessage(HttpMethod.Get, MeUrl);
            request.Headers.Add("Cookie", $"{CookieName}=not-a-real-token");

            var response = await CreateHttpsClient().SendAsync(request);

            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }

        [Fact]
        public async Task BearerHeader_WinsOverCookie()
        {
            var agent = await _factory.LoginAsNewUserAsync("Agent");
            var client = CreateHttpsClient();
            await client.PostAsJsonAsync("/api/auth/login", await AddCredentialsAsync("Customer"));
            client.DefaultRequestHeaders.Authorization = agent.Client.DefaultRequestHeaders.Authorization;

            var me = await client.GetFromJsonAsync<UserWithRoleDto>(MeUrl);

            Assert.Equal(RoleType.Agent, me!.Role);
        }

        [Fact]
        public async Task Logout_ClearsCookie_SoRequestsAreNoLongerAuthenticated()
        {
            var client = CreateHttpsClient();
            await client.PostAsJsonAsync("/api/auth/login", await AddCredentialsAsync());
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync(MeUrl)).StatusCode);

            var logout = await client.PostAsync("/api/auth/logout", null);

            Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(MeUrl)).StatusCode);
        }

        [Fact]
        public async Task Logout_WithoutSession_Returns204()
        {
            var response = await CreateHttpsClient().PostAsync("/api/auth/logout", null);

            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        }

        [Fact]
        public async Task Logout_ClearsCookie_EvenWhenTheTokenInItIsInvalid()
        {
            var client = CreateHttpsClient();
            var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/logout");
            request.Headers.Add("Cookie", $"{CookieName}=expired-or-invalid");

            var response = await client.SendAsync(request);

            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            Assert.Contains("expires=thu, 01 jan 1970", AuthCookieHeader(response).ToLowerInvariant());
        }
    }
}
