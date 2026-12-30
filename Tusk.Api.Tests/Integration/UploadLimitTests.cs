using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Dtos.Admin;
using Tusk.Api.Models;
using Tusk.Api.Services;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class UploadLimitTests : IDisposable
    {
        private const string UsageUrl = "/api/admin/upload-usage";

        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        private static string DoubleUrl(string userId) => $"/api/admin/users/{userId}/double-upload-limit";

        private Task SeedUploadsAsync(string userId, long bytes, double hoursAgo = 1) =>
            _factory.SeedAsync(UploadTestData.Attachment(userId, bytes, hoursAgo));

        private Task SetDoubledUntilAsync(string userId, DateTime until) =>
            _factory.QueryAsync(db => db.Users
                .Where(u => u.Id == userId)
                .ExecuteUpdateAsync(user => user.SetProperty(u => u.UploadLimitDoubledUntil, until)));

        private static async Task<List<UploadUsageDto>> GetUsageAsync(TestUser admin) =>
            (await admin.Client.GetFromJsonAsync<List<UploadUsageDto>>(UsageUrl))!;

        [Theory]
        [InlineData("Customer")]
        [InlineData("Agent")]
        [InlineData("Admin")]
        public async Task Upload_FillsTheLimitExactly_ThenReturns429_AndStoresNothing(string role)
        {
            var user = await _factory.LoginAsNewUserAsync(role);
            await SeedUploadsAsync(user.Id, UploadLimits.PerDay - 5);

            Assert.Equal(HttpStatusCode.Created, (await UploadTestData.PostAsync(user, 5)).StatusCode);
            var refused = await UploadTestData.PostAsync(user, 1);

            Assert.Equal(HttpStatusCode.TooManyRequests, refused.StatusCode);
            Assert.Contains("daily upload limit", await refused.Content.ReadAsStringAsync());
            Assert.Equal(2, await _factory.QueryAsync(db => db.Attachments.CountAsync()));
            Assert.Single(Directory.GetFiles(_factory.AttachmentsPath));
        }

        [Fact]
        public async Task Upload_CountsOnlyYourOwnFiles_FromTheLast24Hours()
        {
            var user = await _factory.LoginAsNewUserAsync("Customer");
            var other = await _factory.AddUserAsync("Customer");
            await SeedUploadsAsync(user.Id, UploadLimits.PerDay, hoursAgo: 24.1);
            await SeedUploadsAsync(other.Id, UploadLimits.PerDay);

            Assert.Equal(HttpStatusCode.Created, (await UploadTestData.PostAsync(user, 5)).StatusCode);
        }

        [Fact]
        public async Task DoubleLimit_LetsThePersonUploadAgain_UpToTwiceTheLimit()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            var user = await _factory.LoginAsNewUserAsync("Customer");
            await SeedUploadsAsync(user.Id, UploadLimits.PerDay);
            Assert.Equal(HttpStatusCode.TooManyRequests, (await UploadTestData.PostAsync(user, 5)).StatusCode);

            var response = await admin.Client.PutAsync(DoubleUrl(user.Id), null);

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var usage = (await response.Content.ReadFromJsonAsync<UploadUsageDto>())!;
            Assert.Equal((user.Id, UploadLimits.PerDay, UploadLimits.PerDay * 2), (usage.UserId, usage.UsedBytes, usage.LimitBytes));
            Assert.InRange(usage.DoubledUntil!.Value, DateTime.UtcNow.AddHours(23.9), DateTime.UtcNow.AddHours(24));

            Assert.Equal(HttpStatusCode.Created, (await UploadTestData.PostAsync(user, 5)).StatusCode);
            await SeedUploadsAsync(user.Id, UploadLimits.PerDay - 5);
            Assert.Equal(HttpStatusCode.TooManyRequests, (await UploadTestData.PostAsync(user, 1)).StatusCode);
        }

        [Fact]
        public async Task DoubledLimit_GoesBackToNormal_WhenItsTimeIsUp()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            var user = await _factory.LoginAsNewUserAsync("Customer");
            await SeedUploadsAsync(user.Id, UploadLimits.PerDay);
            await SetDoubledUntilAsync(user.Id, DateTime.UtcNow.AddMinutes(-1));

            Assert.Equal(HttpStatusCode.TooManyRequests, (await UploadTestData.PostAsync(user, 1)).StatusCode);
            var usage = Assert.Single(await GetUsageAsync(admin));
            Assert.Equal((UploadLimits.PerDay, null), (usage.LimitBytes, usage.DoubledUntil));
        }

        [Fact]
        public async Task Usage_ListsPeopleAtOrNearTheLimit_AndThoseWithADoubledOne_MostUsedFirst()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            var full = await _factory.AddUserAsync("Agent");
            var nearly = await _factory.AddUserAsync("Customer");
            var fine = await _factory.AddUserAsync("Customer");
            var doubled = await _factory.AddUserAsync("Customer");
            var yesterday = await _factory.AddUserAsync("Customer");
            await SeedUploadsAsync(full.Id, UploadLimits.PerDay - 100);
            await SeedUploadsAsync(full.Id, 100);
            await SeedUploadsAsync(nearly.Id, UploadLimits.NearlyUsedUp + 1);
            await SeedUploadsAsync(fine.Id, UploadLimits.NearlyUsedUp);
            await SeedUploadsAsync(yesterday.Id, UploadLimits.PerDay, hoursAgo: 25);
            await SetDoubledUntilAsync(doubled.Id, DateTime.UtcNow.AddHours(1));

            var usage = await GetUsageAsync(admin);

            Assert.Equal(
                [(full.Email!, UploadLimits.PerDay, UploadLimits.PerDay),
                 (nearly.Email!, UploadLimits.NearlyUsedUp + 1, UploadLimits.PerDay),
                 (doubled.Email!, 0, UploadLimits.DoubledPerDay)],
                usage.Select(u => (u.Email, u.UsedBytes, u.LimitBytes)));
            Assert.Equal("Agent Test", usage[0].FullName);
        }

        [Fact]
        public async Task AdminEndpoints_AreForAdminsOnly_AndReportAMissingUser()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            Assert.Equal(HttpStatusCode.Forbidden, (await agent.Client.GetAsync(UsageUrl)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await agent.Client.PutAsync(DoubleUrl(agent.Id), null)).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await admin.Client.PutAsync(DoubleUrl("missing"), null)).StatusCode);
        }
    }

    [Collection(PostgresCollection.Name)]
    public sealed class UploadLimitPostgresTests : IDisposable
    {
        private const int Megabyte = 1024 * 1024;

        private readonly PostgresApiFactory _factory;

        public UploadLimitPostgresTests(PostgresContainerFixture postgres)
        {
            _factory = new PostgresApiFactory(postgres);
        }

        public void Dispose() => _factory.Dispose();

        [Fact]
        public async Task UploadsAtTheSameMoment_CannotGoOverTheLimitTogether()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            var user = await _factory.LoginAsNewUserAsync("Customer");
            await _factory.SeedAsync(UploadTestData.Attachment(user.Id, UploadLimits.PerDay - 5 * Megabyte, hoursAgo: 1));

            var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => UploadTestData.PostAsync(user, 2 * Megabyte)));

            Assert.Equal(2, responses.Count(r => r.StatusCode == HttpStatusCode.Created));
            Assert.Equal(3, responses.Count(r => r.StatusCode == HttpStatusCode.TooManyRequests));

            await admin.Client.PutAsync($"/api/admin/users/{user.Id}/double-upload-limit", null);
            var usage = Assert.Single((await admin.Client.GetFromJsonAsync<List<UploadUsageDto>>("/api/admin/upload-usage"))!);
            Assert.Equal((UploadLimits.PerDay - Megabyte, UploadLimits.DoubledPerDay), (usage.UsedBytes, usage.LimitBytes));
        }
    }

    internal static class UploadTestData
    {
        public static Attachment Attachment(string userId, long bytes, double hoursAgo) => new()
        {
            Id = Guid.CreateVersion7(),
            FileName = "seeded.zip",
            ContentType = "application/zip",
            Size = bytes,
            CreatedAt = DateTime.UtcNow.AddHours(-hoursAgo),
            UploadedById = userId
        };

        public static Task<HttpResponseMessage> PostAsync(TestUser user, int bytes) =>
            user.Client.PostAsync("/api/attachments", new MultipartFormDataContent
            {
                { new ByteArrayContent(new byte[bytes]), "file", "log.txt" }
            });
    }
}
