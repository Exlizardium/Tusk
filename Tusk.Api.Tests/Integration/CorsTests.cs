using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Tusk.Api.Dtos.Tickets;
using Tusk.Api.Models.Enums;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class CorsTests : IDisposable
    {
        private const string AllowedOrigin = "http://localhost:5173";
        private const string AllowOriginHeader = "Access-Control-Allow-Origin";
        private const string AllowCredentialsHeader = "Access-Control-Allow-Credentials";

        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        private HttpClient CreateClientAllowingOrigin() =>
            _factory
                .WithWebHostBuilder(builder => builder.UseSetting("Cors:AllowedOrigins:0", AllowedOrigin))
                .CreateClient();

        private static HttpRequestMessage Preflight(string origin)
        {
            var request = new HttpRequestMessage(HttpMethod.Options, "/api/projects");
            request.Headers.Add("Origin", origin);
            request.Headers.Add("Access-Control-Request-Method", "PUT");
            request.Headers.Add("Access-Control-Request-Headers", "content-type");
            return request;
        }

        [Fact]
        public async Task Preflight_FromAllowedOrigin_IsAllowedWithCredentials()
        {
            var response = await CreateClientAllowingOrigin().SendAsync(Preflight(AllowedOrigin));

            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            Assert.Equal(AllowedOrigin, Assert.Single(response.Headers.GetValues(AllowOriginHeader)));
            Assert.Equal("true", Assert.Single(response.Headers.GetValues(AllowCredentialsHeader)));
            Assert.Contains("PUT", response.Headers.GetValues("Access-Control-Allow-Methods"));
            Assert.Contains("content-type", response.Headers.GetValues("Access-Control-Allow-Headers"));
        }

        [Fact]
        public async Task Preflight_FromOtherOrigin_IsNotAllowed()
        {
            var response = await CreateClientAllowingOrigin().SendAsync(Preflight("http://evil.example"));

            Assert.False(response.Headers.Contains(AllowOriginHeader));
        }

        [Fact]
        public async Task Preflight_WithNoConfiguredOrigins_IsNotAllowed()
        {
            var response = await _factory.CreateClient().SendAsync(Preflight(AllowedOrigin));

            Assert.False(response.Headers.Contains(AllowOriginHeader));
        }

        [Fact]
        public async Task UnauthorizedResponse_CarriesCorsHeaders_SoTheBrowserCanReadIt()
        {
            var request = new HttpRequestMessage(HttpMethod.Get, "/api/projects");
            request.Headers.Add("Origin", AllowedOrigin);

            var response = await CreateClientAllowingOrigin().SendAsync(request);

            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
            Assert.Equal(AllowedOrigin, Assert.Single(response.Headers.GetValues(AllowOriginHeader)));
        }

        [Fact]
        public async Task ErrorFromGlobalExceptionHandler_CarriesCorsHeaders_SoTheBrowserCanReadIt()
        {
            var customer = await _factory.LoginAsNewUserAsync("Customer");
            var client = CreateClientAllowingOrigin();
            client.DefaultRequestHeaders.Authorization = customer.Client.DefaultRequestHeaders.Authorization;

            var request = new HttpRequestMessage(HttpMethod.Post, "/api/projects/999/tickets")
            {
                Content = JsonContent.Create(new CreateTicketDto { Title = "Ticket", Priority = TicketPriority.Low })
            };
            request.Headers.Add("Origin", AllowedOrigin);

            var response = await client.SendAsync(request);

            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
            Assert.Equal(AllowedOrigin, Assert.Single(response.Headers.GetValues(AllowOriginHeader)));
        }
    }
}
