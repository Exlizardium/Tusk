using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Dtos.Tickets;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class TicketHistoryEndpointTests : IAsyncLifetime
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
            _ticket = await _factory.SeedTicketAsync(_project.Id, _customer.Id, "Original");
        }

        public Task DisposeAsync()
        {
            _factory.Dispose();
            return Task.CompletedTask;
        }

        private string Url(string action) => $"/api/projects/{_project.Id}/tickets/{_ticket.Id}/{action}";

        private async Task PutAsync(TestUser user, string action, object? body = null)
        {
            var response = await user.Client.PutAsync(Url(action), body == null ? null : JsonContent.Create(body));
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        private async Task<List<TicketChangeDto>> HistoryAsync() =>
            (await _agent.Client.GetFromJsonAsync<List<TicketChangeDto>>(Url("history")))!;

        private static void AssertChange(TicketChangeDto change, TicketChangeType type, TestUser by, string? from = null, string? to = null)
        {
            Assert.Equal((type, by.Id, from, to), (change.Type, change.UserId, change.From, change.To));
        }

        [Fact]
        public async Task History_StartsEmpty()
        {
            Assert.Empty(await HistoryAsync());
        }

        [Fact]
        public async Task ContentEdit_KeepsTheOldTitle_ButNotTheOldDescription()
        {
            await PutAsync(_customer, "content", new { title = "Original", description = "My password is 1234", version = 1 });
            await PutAsync(_agent, "content", new { title = "Renamed", description = "Removed", version = 2 });

            var history = await HistoryAsync();

            Assert.Equal(3, history.Count);
            AssertChange(history[0], TicketChangeType.Description, _customer);
            AssertChange(history[1], TicketChangeType.Title, _agent, "Original", "Renamed");
            AssertChange(history[2], TicketChangeType.Description, _agent);
            Assert.Equal("Customer Test", history[0].UserName);
        }

        [Fact]
        public async Task SavingTheSameValues_RecordsNothing()
        {
            await PutAsync(_agent, "content", new { title = "Original", description = "", version = 1 });
            await PutAsync(_agent, "status", new { status = 0 });
            await PutAsync(_agent, "priority", new { priority = 1 });

            Assert.Empty(await HistoryAsync());
        }

        [Fact]
        public async Task AddingAndRemovingFiles_IsRecorded()
        {
            var file = await _factory.SeedAsync(new Attachment
            {
                Id = Guid.CreateVersion7(),
                FileName = "a.txt",
                ContentType = "text/plain",
                Size = 1,
                UploadedById = _customer.Id,
                CreatedAt = DateTime.UtcNow
            });

            await PutAsync(_customer, "content", new { title = "Original", attachmentIds = new[] { file.Id }, version = 1 });
            await PutAsync(_customer, "content", new { title = "Original", attachmentIds = new[] { file.Id }, version = 2 });
            await PutAsync(_customer, "content", new { title = "Original", attachmentIds = Array.Empty<Guid>(), version = 3 });

            var history = await HistoryAsync();
            Assert.Equal(2, history.Count);
            Assert.All(history, change => AssertChange(change, TicketChangeType.Files, _customer));
        }

        [Fact]
        public async Task StatusAndPriority_KeepBothValues()
        {
            await PutAsync(_agent, "status", new { status = 1 });
            await PutAsync(_agent, "priority", new { priority = 3 });

            var history = await HistoryAsync();

            Assert.Equal(2, history.Count);
            AssertChange(history[0], TicketChangeType.Status, _agent, "0", "1");
            AssertChange(history[1], TicketChangeType.Priority, _agent, "1", "3");
        }

        [Fact]
        public async Task AssigneeChanges_KeepWhoHadTheTicket_WithNames()
        {
            await PutAsync(_agent, "take");
            await PutAsync(_admin, "take?takeOver=true");
            await PutAsync(_admin, "assign", new { assignedToId = _agent.Id });
            await PutAsync(_agent, "unassign");

            var history = await HistoryAsync();

            Assert.Equal(5, history.Count);
            AssertChange(history[0], TicketChangeType.Assignee, _agent, null, _agent.Id);
            AssertChange(history[1], TicketChangeType.Status, _agent, "0", "1");
            AssertChange(history[2], TicketChangeType.Assignee, _admin, _agent.Id, _admin.Id);
            AssertChange(history[3], TicketChangeType.Assignee, _admin, _admin.Id, _agent.Id);
            AssertChange(history[4], TicketChangeType.Assignee, _agent, _agent.Id, null);
            Assert.Equal(("Agent Test", "Admin Test"), (history[2].FromName, history[2].ToName));
            Assert.Null(history[4].ToName);
            Assert.Null(history[1].FromName);
        }

        [Fact]
        public async Task ClosingAndReopening_KeepsTheReason()
        {
            await PutAsync(_customer, "close", new { reason = 4 });
            await PutAsync(_agent, "reopen");

            var history = await HistoryAsync();

            Assert.Equal(2, history.Count);
            AssertChange(history[0], TicketChangeType.Closed, _customer, null, "4");
            AssertChange(history[1], TicketChangeType.Reopened, _agent);
        }

        [Theory]
        [InlineData(TicketStatus.Open, 2)]
        [InlineData(TicketStatus.InProgress, 1)]
        public async Task ReplyingToAFreeTicket_RecordsThatItWasTaken(TicketStatus status, int expected)
        {
            await _factory.QueryAsync(db => db.Tickets.ExecuteUpdateAsync(t => t.SetProperty(x => x.Status, status)));

            var response = await _agent.Client.PostAsJsonAsync($"/api/tickets/{_ticket.Id}/comments", new { message = "Hi" });
            response.EnsureSuccessStatusCode();
            await _agent.Client.PostAsJsonAsync($"/api/tickets/{_ticket.Id}/comments", new { message = "Again" });

            var history = await HistoryAsync();
            Assert.Equal(expected, history.Count);
            AssertChange(history[0], TicketChangeType.Assignee, _agent, null, _agent.Id);
            if (expected == 2) AssertChange(history[1], TicketChangeType.Status, _agent, "0", "1");
            Assert.Equal(TicketStatus.InProgress, await _factory.QueryAsync(db => db.Tickets.Select(t => t.Status).SingleAsync()));
        }

        [Fact]
        public async Task MakingAnAgentACustomer_RecordsTheReturnToTheQueue()
        {
            await PutAsync(_agent, "take");
            var colleague = await _factory.LoginAsNewUserAsync("Agent");

            var response = await _admin.Client.PutAsJsonAsync($"/api/admin/users/{_agent.Id}/role", new { role = 0 });
            response.EnsureSuccessStatusCode();

            var history = await colleague.Client.GetFromJsonAsync<List<TicketChangeDto>>(Url("history"));
            AssertChange(history!.Last(), TicketChangeType.Assignee, _admin, _agent.Id, null);
        }

        [Fact]
        public async Task RefusedChange_IsNotRecorded()
        {
            await PutAsync(_admin, "take");

            var refused = await _agent.Client.PutAsync(Url("take"), null);

            Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
            Assert.Equal(2, (await HistoryAsync()).Count);
        }

        [Fact]
        public async Task History_IsForStaffOnly()
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await _factory.CreateClient().GetAsync(Url("history"))).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await _customer.Client.GetAsync(Url("history"))).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await _admin.Client.GetAsync(Url("history"))).StatusCode);
        }

        [Fact]
        public async Task History_Returns404_ForAMissingTicket_OrTheWrongProject()
        {
            var other = await _factory.SeedProjectAsync(_admin.Id, "Beta");

            var missing = await _agent.Client.GetAsync($"/api/projects/{_project.Id}/tickets/999/history");
            var wrongProject = await _agent.Client.GetAsync($"/api/projects/{other.Id}/tickets/{_ticket.Id}/history");

            Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, wrongProject.StatusCode);
        }

        [Fact]
        public async Task DeletingTheProject_DeletesTheHistory()
        {
            await PutAsync(_agent, "take");

            (await _admin.Client.DeleteAsync($"/api/projects/{_project.Id}")).EnsureSuccessStatusCode();

            Assert.Equal(0, await _factory.QueryAsync(db => db.TicketChanges.CountAsync()));
        }
    }
}
