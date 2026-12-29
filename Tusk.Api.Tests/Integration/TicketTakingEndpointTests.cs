using System.Net;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Dtos.Tickets;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public class TicketTakingEndpointTests : IDisposable
    {
        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        [Theory]
        [InlineData(TicketStatus.Open)]
        [InlineData(TicketStatus.InProgress)]
        public async Task Take_PutsTheTicketInProgress(TicketStatus status)
        {
            var ticket = await SeedTicketAsync(status);
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            var response = await agent.Client.PutAsync(Url(ticket, "take"), null);

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var saved = await ReloadAsync(ticket);
            Assert.Equal(agent.Id, saved.AssignedToId);
            Assert.Equal(TicketStatus.InProgress, saved.Status);
        }

        [Theory]
        [InlineData("Agent")]
        [InlineData("Admin")]
        public async Task Take_Returns409_WhenSomeoneElseHasTheTicket(string role)
        {
            var holder = await _factory.AddUserAsync("Agent");
            var ticket = await SeedTicketAsync(assignedToId: holder.Id);
            var caller = await _factory.LoginAsNewUserAsync(role);

            var response = await caller.Client.PutAsync(Url(ticket, "take"), null);

            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
            Assert.Equal("Agent Test already has this ticket.", await response.Content.ReadAsStringAsync());
            await AssertUnchangedAsync(ticket);
        }

        [Fact]
        public async Task Take_Returns409_WhenTicketIsClosed()
        {
            var ticket = await SeedTicketAsync(TicketStatus.Closed);
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            var response = await agent.Client.PutAsync(Url(ticket, "take"), null);

            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
            Assert.Equal("This ticket is closed. Reopen it first.", await response.Content.ReadAsStringAsync());
            await AssertUnchangedAsync(ticket);
        }

        [Fact]
        public async Task TakeOver_ReassignsTheTicketToTheAdmin()
        {
            var holder = await _factory.AddUserAsync("Agent");
            var ticket = await SeedTicketAsync(assignedToId: holder.Id);
            var admin = await _factory.LoginAsNewUserAsync("Admin");

            var response = await admin.Client.PutAsync(Url(ticket, "take?takeOver=true"), null);

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Equal(admin.Id, (await ReloadAsync(ticket)).AssignedToId);
        }

        [Fact]
        public async Task TakeOver_Returns403_ForAgent()
        {
            var holder = await _factory.AddUserAsync("Agent");
            var ticket = await SeedTicketAsync(assignedToId: holder.Id);
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            var response = await agent.Client.PutAsync(Url(ticket, "take?takeOver=true"), null);

            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
            await AssertUnchangedAsync(ticket);
        }

        [Theory]
        [InlineData("assign")]
        [InlineData("unassign")]
        public async Task AgentsCantGiveAwayAColleaguesTicket(string action)
        {
            var holder = await _factory.AddUserAsync("Agent");
            var ticket = await SeedTicketAsync(assignedToId: holder.Id);
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            var response = await agent.Client.PutAsJsonAsync(Url(ticket, action), new AssignTicketDto { AssignedToId = agent.Id });

            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
            Assert.Equal(
                "Agent Test has this ticket. Only they or an admin can hand it over.",
                await response.Content.ReadAsStringAsync());
            await AssertUnchangedAsync(ticket);
        }

        [Theory]
        [InlineData("assign", true)]
        [InlineData("assign", false)]
        [InlineData("unassign", true)]
        [InlineData("unassign", false)]
        public async Task TheHolderAndAdminsCanGiveATicketAway(string action, bool asHolder)
        {
            var caller = await _factory.LoginAsNewUserAsync(asHolder ? "Agent" : "Admin");
            var colleague = await _factory.AddUserAsync("Agent");
            var holderId = asHolder ? caller.Id : (await _factory.AddUserAsync("Agent")).Id;
            var ticket = await SeedTicketAsync(assignedToId: holderId);

            var response = await caller.Client.PutAsJsonAsync(Url(ticket, action), new AssignTicketDto { AssignedToId = colleague.Id });

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Equal(action == "assign" ? colleague.Id : null, (await ReloadAsync(ticket)).AssignedToId);
        }

        [Theory]
        [InlineData("take")]
        [InlineData("unassign")]
        public async Task Returns404_WhenTicketDoesNotExist(string action)
        {
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            var response = await agent.Client.PutAsync($"/api/projects/1/tickets/999/{action}", null);

            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }

        [Fact]
        public async Task Assign_PutsTheTicketInProgress()
        {
            var ticket = await SeedTicketAsync();
            var colleague = await _factory.AddUserAsync("Agent");
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            var response = await agent.Client.PutAsJsonAsync(Url(ticket, "assign"), new AssignTicketDto { AssignedToId = colleague.Id });

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var saved = await ReloadAsync(ticket);
            Assert.Equal(colleague.Id, saved.AssignedToId);
            Assert.Equal(TicketStatus.InProgress, saved.Status);
        }

        [Fact]
        public async Task Assign_Returns409_WhenTicketIsClosed()
        {
            var ticket = await SeedTicketAsync(TicketStatus.Closed);
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            var response = await agent.Client.PutAsJsonAsync(Url(ticket, "assign"), new AssignTicketDto { AssignedToId = agent.Id });

            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
            Assert.Equal("This ticket is closed. Reopen it first.", await response.Content.ReadAsStringAsync());
            await AssertUnchangedAsync(ticket);
        }

        [Fact]
        public async Task Assign_ExplainsProblemsInPlainWords()
        {
            var ticket = await SeedTicketAsync();
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            foreach (var (assigneeId, expected) in new[]
            {
                ("", "Choose a person."),
                ("no-such-user", "This person no longer has an account."),
                (ticket.CustomerId, "Tickets can only be assigned to agents and admins.")
            })
            {
                var response = await agent.Client.PutAsJsonAsync(Url(ticket, "assign"), new AssignTicketDto { AssignedToId = assigneeId });

                Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
                Assert.Contains(expected, await response.Content.ReadAsStringAsync());
            }
        }

        [Fact]
        public async Task AssignableUsers_ListsAgentsAndAdminsByName()
        {
            await _factory.AddUserAsync("Customer");
            var agent = await _factory.LoginAsNewUserAsync("Agent");
            var admin = await _factory.AddUserAsync("Admin");

            var users = await agent.Client.GetFromJsonAsync<List<AssignableUserDto>>("/api/users/assignable");

            Assert.Equal([admin.Id, agent.Id], users!.Select(u => u.Id));
            Assert.Equal(["Admin Test", "Agent Test"], users!.Select(u => u.FullName));
            Assert.Equal(admin.Email, users![0].Email);
        }

        [Fact]
        public async Task AssignableUsers_Returns403_ForCustomer()
        {
            var customer = await _factory.LoginAsNewUserAsync("Customer");

            var response = await customer.Client.GetAsync("/api/users/assignable");

            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        }

        [Theory]
        [InlineData("Agent")]
        [InlineData("Admin")]
        public async Task StaffMessage_TakesAFreeTicket(string role)
        {
            var ticket = await SeedTicketAsync();
            var staff = await _factory.LoginAsNewUserAsync(role);

            await SendMessageAsync(staff.Client, ticket);

            var saved = await ReloadAsync(ticket);
            Assert.Equal(staff.Id, saved.AssignedToId);
            Assert.Equal(TicketStatus.InProgress, saved.Status);
            Assert.Equal(ticket.Version + 1, saved.Version);
            Assert.NotNull(saved.UpdatedAt);
        }

        [Theory]
        [InlineData("Agent")]
        [InlineData("Admin")]
        public async Task StaffMessage_LeavesAColleaguesTicketAlone(string role)
        {
            var holder = await _factory.AddUserAsync("Agent");
            var ticket = await SeedTicketAsync(assignedToId: holder.Id);
            var staff = await _factory.LoginAsNewUserAsync(role);

            await SendMessageAsync(staff.Client, ticket);

            await AssertUnchangedAsync(ticket);
        }

        [Fact]
        public async Task StaffMessage_LeavesAClosedTicketAlone()
        {
            var ticket = await SeedTicketAsync(TicketStatus.Closed);
            var agent = await _factory.LoginAsNewUserAsync("Agent");

            await SendMessageAsync(agent.Client, ticket);

            await AssertUnchangedAsync(ticket);
        }

        [Theory]
        [InlineData("Customer")]
        [InlineData("Agent")]
        public async Task ReportersMessage_LeavesTheTicketFree(string role)
        {
            var reporter = await _factory.LoginAsNewUserAsync(role);
            var ticket = await SeedTicketAsync(customerId: reporter.Id);

            await SendMessageAsync(reporter.Client, ticket);

            await AssertUnchangedAsync(ticket);
        }

        private static async Task SendMessageAsync(HttpClient client, Ticket ticket)
        {
            var response = await client.PostAsJsonAsync($"/api/tickets/{ticket.Id}/comments", new { message = "Looking into it" });
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        }

        private static string Url(Ticket ticket, string action) =>
            $"/api/projects/{ticket.ProjectId}/tickets/{ticket.Id}/{action}";

        private async Task<Ticket> SeedTicketAsync(TicketStatus status = TicketStatus.Open, string? assignedToId = null, string? customerId = null)
        {
            customerId ??= (await _factory.AddUserAsync("Customer")).Id;
            var project = await _factory.SeedProjectAsync(customerId);
            return await _factory.SeedAsync(new Ticket
            {
                Title = "Ticket",
                Status = status,
                Priority = TicketPriority.Medium,
                CustomerId = customerId,
                AssignedToId = assignedToId,
                ProjectId = project.Id,
                CreatedAt = DateTime.UtcNow
            });
        }

        private Task<Ticket> ReloadAsync(Ticket ticket) =>
            _factory.QueryAsync(db => db.Tickets.SingleAsync(t => t.Id == ticket.Id));

        private async Task AssertUnchangedAsync(Ticket ticket)
        {
            var saved = await ReloadAsync(ticket);
            Assert.Equal(ticket.AssignedToId, saved.AssignedToId);
            Assert.Equal(ticket.Status, saved.Status);
            Assert.Equal(ticket.Version, saved.Version);
        }
    }
}
