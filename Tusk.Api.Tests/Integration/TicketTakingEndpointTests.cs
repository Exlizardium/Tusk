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

        private static string Url(Ticket ticket, string action) =>
            $"/api/projects/{ticket.ProjectId}/tickets/{ticket.Id}/{action}";

        private async Task<Ticket> SeedTicketAsync(TicketStatus status = TicketStatus.Open, string? assignedToId = null)
        {
            var customer = await _factory.AddUserAsync("Customer");
            var project = await _factory.SeedProjectAsync(customer.Id);
            return await _factory.SeedAsync(new Ticket
            {
                Title = "Ticket",
                Status = status,
                Priority = TicketPriority.Medium,
                CustomerId = customer.Id,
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
