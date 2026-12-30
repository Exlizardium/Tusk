using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Dtos.Common;
using Tusk.Api.Dtos.Labels;
using Tusk.Api.Dtos.Tickets;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class LabelEndpointTests : IAsyncLifetime
    {
        private readonly TuskApiFactory _factory = new();

        private TestUser _customer = null!;
        private TestUser _agent = null!;
        private TestUser _admin = null!;
        private Project _project = null!;
        private Ticket _ticket = null!;

        public async Task InitializeAsync()
        {
            _customer = await _factory.LoginAsNewUserAsync("Customer");
            _agent = await _factory.LoginAsNewUserAsync("Agent");
            _admin = await _factory.LoginAsNewUserAsync("Admin");
            _project = await _factory.SeedProjectAsync(_admin.Id);
            _ticket = await _factory.SeedTicketAsync(_project.Id, _customer.Id);
        }

        public Task DisposeAsync()
        {
            _factory.Dispose();
            return Task.CompletedTask;
        }

        private string TicketUrl => $"/api/projects/{_project.Id}/tickets/{_ticket.Id}";

        private async Task<LabelDto> CreateAsync(string name, LabelColor color = LabelColor.Clay)
        {
            var response = await _admin.Client.PostAsJsonAsync("/api/labels", new { name, color });
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            return (await response.Content.ReadFromJsonAsync<LabelDto>())!;
        }

        private async Task<TicketDto> PutOnTicketAsync(LabelDto label)
        {
            var response = await _agent.Client.PutAsync($"{TicketUrl}/labels/{label.Id}", null);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            return (await response.Content.ReadFromJsonAsync<TicketDto>())!;
        }

        private async Task<List<LabelListItemDto>> ListAsync() =>
            (await _agent.Client.GetFromJsonAsync<List<LabelListItemDto>>("/api/labels"))!;

        private static IEnumerable<string> Names(TicketDto? ticket) => ticket!.Labels.Select(l => l.Name);

        [Fact]
        public async Task Labels_AreListedByName_WithTheirTicketCount()
        {
            await CreateAsync("question");
            var bug = await CreateAsync("  Bug  ", LabelColor.Berry);
            await PutOnTicketAsync(bug);

            var labels = await ListAsync();

            Assert.Equal(["Bug", "question"], labels.Select(l => l.Name));
            Assert.Equal([1, 0], labels.Select(l => l.TicketCount));
            Assert.Equal(LabelColor.Berry, labels[0].Color);
        }

        [Fact]
        public async Task Names_AreUnique_IgnoringCaseAndSpaces()
        {
            var bug = await CreateAsync("Bug");
            var billing = await CreateAsync("Billing");

            var created = await _admin.Client.PostAsJsonAsync("/api/labels", new { name = " bUG ", color = 0 });
            var renamed = await _admin.Client.PutAsJsonAsync($"/api/labels/{billing.Id}", new { name = "BUG", color = 0 });
            var recased = await _admin.Client.PutAsJsonAsync($"/api/labels/{bug.Id}", new { name = "BUG", color = 3 });

            Assert.Equal(HttpStatusCode.Conflict, created.StatusCode);
            Assert.Equal("There's already a label with this name.", await created.Content.ReadAsStringAsync());
            Assert.Equal(HttpStatusCode.Conflict, renamed.StatusCode);
            Assert.Equal(HttpStatusCode.OK, recased.StatusCode);
            Assert.Equal(["Billing", "BUG"], (await ListAsync()).Select(l => l.Name));
        }

        [Theory]
        [InlineData("""{ "color": 0 }""", "Enter a name.")]
        [InlineData("""{ "name": "  ", "color": 0 }""", "Enter a name.")]
        [InlineData("""{ "name": "1234567890123456789012345678901", "color": 0 }""", "Use at most 30 characters.")]
        [InlineData("""{ "name": "Bug" }""", "Choose a color.")]
        [InlineData("""{ "name": "Bug", "color": 8 }""", "Choose a color.")]
        public async Task InvalidLabels_AreRefused(string body, string message)
        {
            var response = await _admin.Client.PostAsync(
                "/api/labels", new StringContent(body, System.Text.Encoding.UTF8, "application/json"));

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Contains(message.Replace("'", "\\u0027"), await response.Content.ReadAsStringAsync());
        }

        [Fact]
        public async Task OnlyAdmins_ManageLabels_AndOnlyStaffSeeThem()
        {
            var label = await CreateAsync("Bug");
            var body = new { name = "Other", color = 0 };

            foreach (var user in new[] { _agent, _customer })
            {
                Assert.Equal(HttpStatusCode.Forbidden, (await user.Client.PostAsJsonAsync("/api/labels", body)).StatusCode);
                Assert.Equal(HttpStatusCode.Forbidden, (await user.Client.PutAsJsonAsync($"/api/labels/{label.Id}", body)).StatusCode);
                Assert.Equal(HttpStatusCode.Forbidden, (await user.Client.DeleteAsync($"/api/labels/{label.Id}")).StatusCode);
            }
            Assert.Equal(HttpStatusCode.Forbidden, (await _customer.Client.GetAsync("/api/labels")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await _customer.Client.PutAsync($"{TicketUrl}/labels/{label.Id}", null)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await _customer.Client.DeleteAsync($"{TicketUrl}/labels/{label.Id}")).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await _factory.CreateClient().GetAsync("/api/labels")).StatusCode);
        }

        [Fact]
        public async Task PuttingLabelsOn_AndTakingThemOff_LeavesTheVersionAlone_AndIsInTheHistory()
        {
            var question = await CreateAsync("Question");
            var bug = await CreateAsync("Bug");

            await PutOnTicketAsync(question);
            await PutOnTicketAsync(bug);
            var labelled = await PutOnTicketAsync(bug);
            Assert.Equal(["Bug", "Question"], Names(labelled));

            var url = $"{TicketUrl}/labels/{question.Id}";
            var removed = await (await _agent.Client.DeleteAsync(url)).Content.ReadFromJsonAsync<TicketDto>();
            Assert.Equal(HttpStatusCode.OK, (await _agent.Client.DeleteAsync(url)).StatusCode);

            Assert.Equal(["Bug"], Names(removed));
            Assert.Equal(1, removed!.Version);
            Assert.Null(removed.UpdatedAt);
            var history = await _agent.Client.GetFromJsonAsync<List<TicketChangeDto>>($"{TicketUrl}/history");
            Assert.Equal(
                [
                    (TicketChangeType.LabelAdded, null, "Question"),
                    (TicketChangeType.LabelAdded, null, "Bug"),
                    (TicketChangeType.LabelRemoved, "Question", null)
                ],
                history!.Select(c => (c.Type, c.From, c.To)));
        }

        [Fact]
        public async Task MissingLabelTicketOrProject_Returns404()
        {
            var bug = await CreateAsync("Bug");
            var other = await _factory.SeedProjectAsync(_admin.Id, "Beta");

            var missingLabel = await _agent.Client.PutAsync($"{TicketUrl}/labels/999", null);

            Assert.Equal(HttpStatusCode.NotFound, missingLabel.StatusCode);
            Assert.Contains("This label no longer exists.", await missingLabel.Content.ReadAsStringAsync());
            foreach (var path in new[] { $"{_project.Id}/tickets/999", $"{other.Id}/tickets/{_ticket.Id}" })
            {
                Assert.Equal(HttpStatusCode.NotFound, (await _agent.Client.PutAsync($"/api/projects/{path}/labels/{bug.Id}", null)).StatusCode);
                Assert.Equal(HttpStatusCode.NotFound, (await _agent.Client.DeleteAsync($"/api/projects/{path}/labels/{bug.Id}")).StatusCode);
            }
            Assert.Equal(HttpStatusCode.NotFound, (await _admin.Client.PutAsJsonAsync("/api/labels/999", new { name = "New", color = 0 })).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, (await _admin.Client.DeleteAsync("/api/labels/999")).StatusCode);
        }

        [Fact]
        public async Task DeletingALabel_TakesItOffTickets_ButKeepsTheHistory()
        {
            var bug = await CreateAsync("Bug");
            await PutOnTicketAsync(bug);

            Assert.Equal(HttpStatusCode.NoContent, (await _admin.Client.DeleteAsync($"/api/labels/{bug.Id}")).StatusCode);

            Assert.Empty(Names(await _agent.Client.GetFromJsonAsync<TicketDto>(TicketUrl)));
            Assert.Equal("Bug", await _factory.QueryAsync(db => db.TicketChanges.Select(c => c.To).SingleAsync()));
        }

        [Fact]
        public async Task StaffLists_ShowAndFilterByLabel()
        {
            var bug = await CreateAsync("Bug");
            var unused = await CreateAsync("Unused");
            await PutOnTicketAsync(bug);
            await _factory.SeedTicketAsync(_project.Id, _customer.Id, "Unlabelled", _agent.Id);
            await _factory.QueryAsync(db => db.Tickets.ExecuteUpdateAsync(t => t.SetProperty(x => x.AssignedToId, _agent.Id)));

            foreach (var list in new[] { "/api/tickets", "/api/tickets/assigned", $"/api/projects/{_project.Id}/tickets" })
            {
                var all = await _agent.Client.GetFromJsonAsync<PagedResultDto<TicketDto>>(list);
                var bugs = await _agent.Client.GetFromJsonAsync<PagedResultDto<TicketDto>>($"{list}?labelId={bug.Id}");
                var none = await _agent.Client.GetFromJsonAsync<PagedResultDto<TicketDto>>($"{list}?labelId={unused.Id}");

                Assert.Equal((2, 1, 0), (all!.TotalCount, bugs!.TotalCount, none!.TotalCount));
                Assert.Equal(["Bug"], Names(bugs.Items.Single()));
            }
        }

        [Fact]
        public async Task Customers_NeverGetLabels_NorCanTheyFindThemWithTheFilter()
        {
            var bug = await CreateAsync("Bug");
            var unused = await CreateAsync("Unused");
            await PutOnTicketAsync(bug);

            foreach (var list in new[] { "/api/tickets/mine", $"/api/projects/{_project.Id}/tickets" })
            {
                var page = await _customer.Client.GetFromJsonAsync<PagedResultDto<TicketDto>>($"{list}?labelId={unused.Id}");
                Assert.Empty(Names(Assert.Single(page!.Items)));
            }

            var responses = new[]
            {
                await _customer.Client.GetAsync(TicketUrl),
                await _customer.Client.PutAsJsonAsync($"{TicketUrl}/content", new { title = "New", version = 1 }),
                await _customer.Client.PutAsJsonAsync($"{TicketUrl}/content", new { title = "Newer", version = 1 }),
                await _customer.Client.PutAsJsonAsync($"{TicketUrl}/close", new { reason = 0 }),
                await _customer.Client.PutAsync($"{TicketUrl}/reopen", null)
            };

            Assert.Equal([200, 200, 409, 200, 200], responses.Select(r => (int)r.StatusCode));
            foreach (var response in responses)
                Assert.Empty(Names(await response.Content.ReadFromJsonAsync<TicketDto>()));
            Assert.Equal(["Bug"], Names(await _agent.Client.GetFromJsonAsync<TicketDto>(TicketUrl)));
        }
    }
}
