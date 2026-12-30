using System.Net.Http.Json;
using System.Text.Json;
using DotNet.Testcontainers.Builders;
using DotNet.Testcontainers.Containers;
using MailKit.Security;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Tusk.Api.Services;
using Tusk.Api.Services.Implementations;
using Tusk.Api.Services.Interfaces;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class EmailTests : IDisposable
    {
        private static readonly EmailMessage Hello = new("ann@test.local", "Hello", "Hi Ann");
        private static readonly EmailMessage Second = new("bob@test.local", "Second", "Hi Bob");

        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        private void Enqueue(EmailMessage message) =>
            _factory.Services.GetRequiredService<IEmailQueue>().Enqueue(message);

        [Fact]
        public async Task QueuedMessages_AreSentInOrder()
        {
            Enqueue(Hello);
            Enqueue(Second);

            Assert.Equal(Hello, await _factory.Emails.WaitForNextAsync());
            Assert.Equal(Second, await _factory.Emails.WaitForNextAsync());
        }

        [Fact]
        public async Task Sending_IsTriedAgain_WhenTheMailServerFails()
        {
            _factory.Emails.ShouldFail = (_, attempt) => attempt < 3;

            Enqueue(Hello);

            Assert.Equal(Hello, await _factory.Emails.WaitForNextAsync());
            Assert.Equal(3, _factory.Emails.Attempts);
        }

        [Fact]
        public async Task AMessageThatCannotBeSent_IsGivenUp_AndTheNextOneIsStillSent()
        {
            _factory.Emails.ShouldFail = (message, _) => message == Hello;

            Enqueue(Hello);
            Enqueue(Second);

            Assert.Equal(Second, await _factory.Emails.WaitForNextAsync());
            Assert.Equal(4, _factory.Emails.Attempts);
        }

        [Theory]
        [InlineData("Email:Host", "", "Email:Host is not set.")]
        [InlineData("Email:From", "", "Email:From is not set.")]
        [InlineData("Email:From", "nobody", "Email:From is not an email address.")]
        [InlineData("Email:Security", "None", "Email:Security must be StartTls or SslOnConnect")]
        [InlineData("Email:Security", "Auto", "Email:Security must be StartTls or SslOnConnect")]
        public void Startup_Fails_WhenTheSettingsAreWrong(string key, string value, string expected)
        {
            using var app = _factory.WithWebHostBuilder(builder =>
                builder.UseSetting("Email:UserName", "user").UseSetting(key, value));

            var failure = Assert.ThrowsAny<Exception>(() => app.CreateClient());

            Assert.Contains(expected, failure.ToString());
        }

        [Fact]
        public async Task SmtpEmailSender_DeliversToAMailServer()
        {
            await using var mailpit = new ContainerBuilder("axllent/mailpit:v1.35")
                .WithPortBinding(1025, assignRandomHostPort: true)
                .WithPortBinding(8025, assignRandomHostPort: true)
                .WithWaitStrategy(Wait.ForUnixContainer().UntilHttpRequestIsSucceeded(request => request.ForPath("/readyz").ForPort(8025)))
                .Build();
            await mailpit.StartAsync();
            var sender = new SmtpEmailSender(Options.Create(new EmailOptions
            {
                Host = mailpit.Hostname,
                Port = mailpit.GetMappedPublicPort(1025),
                Security = SecureSocketOptions.None,
                From = "tusk@test.local"
            }));

            await sender.SendAsync(new EmailMessage("ann@test.local", "Grüße\r\nBcc: eve@test.local", "Žofie, https://tusk.test/?a=1&b=2"), CancellationToken.None);

            using var http = new HttpClient { BaseAddress = new Uri($"http://{mailpit.Hostname}:{mailpit.GetMappedPublicPort(8025)}") };
            var mail = await http.GetFromJsonAsync<JsonElement>("/api/v1/message/latest");
            Assert.Equal("tusk@test.local", mail.GetProperty("From").GetProperty("Address").GetString());
            Assert.Equal("ann@test.local", Assert.Single(mail.GetProperty("To").EnumerateArray()).GetProperty("Address").GetString());
            Assert.StartsWith("Grüße", mail.GetProperty("Subject").GetString());
            Assert.Empty(mail.GetProperty("Bcc").EnumerateArray());
            Assert.Equal("Žofie, https://tusk.test/?a=1&b=2", mail.GetProperty("Text").GetString()!.TrimEnd());
        }
    }
}
