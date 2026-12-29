using System.Net;
using System.Net.Http.Json;
using Tusk.Api.Dtos.Common;
using Tusk.Api.Dtos.Tickets;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class TicketSortingTests : IDisposable
    {
        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        private Task<ApplicationUser> SeedPersonAsync(string firstName, string lastName) =>
            _factory.SeedAsync(new ApplicationUser
            {
                UserName = $"{firstName}-{lastName}",
                Email = $"{firstName}.{lastName}@test.local",
                FirstName = firstName,
                LastName = lastName
            });

        private static async Task<string[]> TitlesAsync(HttpClient client, string url)
        {
            var result = await client.GetFromJsonAsync<PagedResultDto<TicketDto>>(url);
            return result!.Items.Select(t => t.Title).ToArray();
        }

        private async Task<TestUser> SeedThreeTicketsAsync()
        {
            var agent = await _factory.LoginAsNewUserAsync("Agent");
            var annZimmer = await SeedPersonAsync("Ann", "Zimmer");
            var annBaker = await SeedPersonAsync("Ann", "Baker");
            var carl = await SeedPersonAsync("Carl", "Adams");
            var website = await _factory.SeedAsync(new Project { Name = "Website", CreatedById = agent.Id });
            var mobile = await _factory.SeedAsync(new Project { Name = "Mobile app", CreatedById = agent.Id });
            var billing = await _factory.SeedAsync(new Project { Name = "Billing", CreatedById = agent.Id });
            var start = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

            await _factory.SeedAsync(new Ticket
            {
                Title = "B", Status = TicketStatus.Closed, Priority = TicketPriority.Low, ProjectId = website.Id,
                CustomerId = annZimmer.Id, AssignedToId = carl.Id, CreatedAt = start.AddDays(1)
            });
            await _factory.SeedAsync(new Ticket
            {
                Title = "C", Status = TicketStatus.Open, Priority = TicketPriority.Critical, ProjectId = billing.Id,
                CustomerId = carl.Id, AssignedToId = null, CreatedAt = start.AddDays(2)
            });
            await _factory.SeedAsync(new Ticket
            {
                Title = "A", Status = TicketStatus.InProgress, Priority = TicketPriority.High, ProjectId = mobile.Id,
                CustomerId = annBaker.Id, AssignedToId = annBaker.Id, CreatedAt = start.AddDays(3)
            });
            return agent;
        }

        [Theory]
        [InlineData("title", "ABC", "CBA")]
        [InlineData("status", "CAB", "BAC")]
        [InlineData("priority", "BAC", "CAB")]
        [InlineData("project", "CAB", "BAC")]
        [InlineData("customer", "ABC", "CBA")]
        [InlineData("assignedTo", "ABC", "BAC")]
        [InlineData("created", "BCA", "ACB")]
        public async Task SortsByColumn_InBothDirections(string column, string ascending, string descending)
        {
            var agent = await SeedThreeTicketsAsync();

            Assert.Equal(ascending, string.Concat(await TitlesAsync(agent.Client, $"/api/tickets?sortBy={column}")));
            Assert.Equal(descending, string.Concat(await TitlesAsync(agent.Client, $"/api/tickets?sortBy={column}&descending=true")));
        }

        [Fact]
        public async Task EqualValues_KeepTheUsualOrderOfEachList_AcrossPages()
        {
            var agent = await _factory.LoginAsNewUserAsync("Agent");
            var project = await _factory.SeedAsync(new Project { Name = "Website", CreatedById = agent.Id });
            var start = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
            for (var i = 1; i <= 4; i++)
                await _factory.SeedAsync(new Ticket
                {
                    Title = $"{i}", Status = TicketStatus.Open, Priority = TicketPriority.Low, ProjectId = project.Id,
                    CustomerId = agent.Id, AssignedToId = agent.Id, CreatedAt = start.AddDays(i / 2)
                });

            async Task<string> AllPagesAsync(string path)
            {
                var pages = new List<string>();
                for (var page = 1; page <= 4; page++)
                    pages.AddRange(await TitlesAsync(agent.Client, $"{path}?sortBy=priority&pageSize=1&page={page}"));
                return string.Concat(pages);
            }

            Assert.Equal("1234", await AllPagesAsync("/api/tickets"));
            Assert.Equal("4321", await AllPagesAsync("/api/tickets/mine"));
            Assert.Equal("4321", await AllPagesAsync("/api/tickets/assigned"));
            Assert.Equal("4321", await AllPagesAsync($"/api/projects/{project.Id}/tickets"));
        }

        [Theory]
        [InlineData("password")]
        [InlineData("99")]
        public async Task UnknownColumn_Returns400(string column)
        {
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            var response = await agent.Client.GetAsync($"/api/tickets?sortBy={column}");

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }
    }
}
