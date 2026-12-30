using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Tusk.Api.Controllers;
using Tusk.Api.Data;
using Tusk.Api.Models;
using Tusk.Api.Dtos.Admin;
using Tusk.Api.Dtos.Common;
using Tusk.Api.Dtos.Projects;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    [Collection(PostgresCollection.Name)]
    public sealed class PostgresTests : IDisposable
    {
        private readonly PostgresApiFactory _factory;

        public PostgresTests(PostgresContainerFixture postgres)
        {
            _factory = new PostgresApiFactory(postgres);
        }

        public void Dispose() => _factory.Dispose();

        [Fact]
        public void App_UsesPerTestPostgresDatabase_NotConfiguredDevDatabase()
        {
            using var scope = _factory.Services.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            Assert.Equal("Npgsql.EntityFrameworkCore.PostgreSQL", context.Database.ProviderName);
            Assert.Equal(
                new NpgsqlConnectionStringBuilder(_factory.ConnectionString).Database,
                context.Database.GetDbConnection().Database);
        }

        [Fact]
        public async Task StaffAnsweringAtTheSameMoment_AllGetTheirMessageSaved_AndOneGetsTheTicket()
        {
            var customer = await _factory.AddUserAsync("Customer");
            var project = await _factory.SeedProjectAsync(customer.Id);
            var ticket = await _factory.SeedTicketAsync(project.Id, customer.Id);
            var staff = new List<TestUser>();
            for (var i = 0; i < 5; i++) staff.Add(await _factory.LoginAsNewUserAsync("Agent"));

            var responses = await Task.WhenAll(staff.Select(agent =>
                agent.Client.PostAsJsonAsync($"/api/tickets/{ticket.Id}/comments", new { message = "On it" })));

            Assert.All(responses, response => Assert.Equal(HttpStatusCode.Created, response.StatusCode));
            var saved = await _factory.QueryAsync(db => db.Tickets.SingleAsync());
            Assert.Contains(saved.AssignedToId, staff.Select(agent => agent.Id));
            Assert.Equal(ticket.Version + 1, saved.Version);
        }

        [Fact]
        public async Task CreatingTheSameLabelAtTheSameMoment_KeepsOne()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");

            var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ =>
                admin.Client.PostAsJsonAsync("/api/labels", new { name = "Bug", color = 0 })));

            Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Created);
            foreach (var refused in responses.Where(response => response.StatusCode != HttpStatusCode.Created))
            {
                Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
                Assert.Contains("already a label with this name.", await refused.Content.ReadAsStringAsync());
            }
            Assert.Equal(1, await _factory.QueryAsync(db => db.Labels.CountAsync()));
        }

        [Fact]
        public async Task DemotingTwoAdminsConcurrently_AbortsOne_SoAnAdminRemains()
        {
            var adminA = await _factory.AddUserAsync("Admin");
            var adminB = await _factory.AddUserAsync("Admin");

            using var scopeA = _factory.Services.CreateScope();
            using var scopeB = _factory.Services.CreateScope();
            var contextA = scopeA.ServiceProvider.GetRequiredService<AppDbContext>();
            var contextB = scopeB.ServiceProvider.GetRequiredService<AppDbContext>();
            var usersA = scopeA.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var usersB = scopeB.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

            await using var transactionA = await contextA.Database.BeginTransactionAsync(AdminController.RoleChangeIsolationLevel);
            await using var transactionB = await contextB.Database.BeginTransactionAsync(AdminController.RoleChangeIsolationLevel);
            Assert.Equal(2, (await usersA.GetUsersInRoleAsync("Admin")).Count);
            Assert.Equal(2, (await usersB.GetUsersInRoleAsync("Admin")).Count);

            await usersA.RemoveFromRoleAsync((await usersA.FindByIdAsync(adminA.Id))!, "Admin");
            await transactionA.CommitAsync();

            var failure = await Record.ExceptionAsync(async () =>
            {
                await usersB.RemoveFromRoleAsync((await usersB.FindByIdAsync(adminB.Id))!, "Admin");
                await transactionB.CommitAsync();
            });

            var postgresErrors = new List<string>();
            for (var current = failure; current != null; current = current.InnerException)
            {
                if (current is PostgresException postgresException)
                    postgresErrors.Add(postgresException.SqlState);
            }
            Assert.Equal([PostgresErrorCodes.SerializationFailure], postgresErrors);
            using var verify = _factory.CreateContext();
            var adminRoleId = await verify.Roles.Where(r => r.Name == "Admin").Select(r => r.Id).SingleAsync();
            Assert.Equal(1, await verify.UserRoles.CountAsync(ur => ur.RoleId == adminRoleId));
        }

        [Fact]
        public async Task Migrations_ApplyCleanly_WithNoPendingMigrationsOrModelChanges()
        {
            using var context = _factory.CreateContext();

            Assert.Empty(await context.Database.GetPendingMigrationsAsync());
            Assert.Equal(context.Database.GetMigrations(), await context.Database.GetAppliedMigrationsAsync());
            Assert.False(context.Database.HasPendingModelChanges());
        }

        [Fact]
        public async Task Migrations_ConfirmTheEmailsOfAccountsThatAlreadyExist()
        {
            await _factory.AddUserAsync("Customer", emailConfirmed: false);
            using var context = _factory.CreateContext();

            await context.Database.MigrateAsync("AddAttachments");
            await context.Database.MigrateAsync();

            Assert.True(await context.Users.Select(user => user.EmailConfirmed).SingleAsync());
        }

        [Fact]
        public async Task CreateProject_Returns409_WhenNameAlreadyExists()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            var first = await admin.Client.PostAsJsonAsync("/api/projects", new CreateProjectDto { Name = "Alpha" });
            Assert.Equal(HttpStatusCode.Created, first.StatusCode);

            var response = await admin.Client.PostAsJsonAsync("/api/projects", new CreateProjectDto { Name = "Alpha" });

            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
            var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
            Assert.Equal(409, problem!.Status);
            Assert.Equal("There's already a project with this name.", problem.Title);
            Assert.Equal(1, await _factory.QueryAsync(db => db.Projects.CountAsync()));
        }

        [Fact]
        public async Task UpdateProject_Returns409_WhenRenamedToExistingName()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            await _factory.SeedProjectAsync(admin.Id, "Alpha");
            var beta = await _factory.SeedProjectAsync(admin.Id, "Beta");

            var response = await admin.Client.PutAsJsonAsync($"/api/projects/{beta.Id}", new UpdateProjectDto { Name = "Alpha", Version = 1 });

            Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
            var stored = await _factory.QueryAsync(db => db.Projects.SingleAsync(p => p.Id == beta.Id));
            Assert.Equal("Beta", stored.Name);
        }

        [Theory]
        [InlineData("search=CUSTOMER%20t", 1)]
        [InlineData("search=%25", 0)]
        [InlineData("role=0", 1)]
        public async Task GetUsers_SearchesOnPostgres(string query, int expectedCount)
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            await _factory.AddUserAsync("Customer");

            var page = await admin.Client.GetFromJsonAsync<PagedResultDto<UserWithRoleDto>>($"/api/admin/users-with-roles?{query}");

            Assert.Equal(expectedCount, page!.TotalCount);
        }

        [Fact]
        public async Task SetRole_ReleasesTickets_WhenAgentBecomesCustomer()
        {
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            var agent = await _factory.AddUserAsync("Agent");
            var project = await _factory.SeedProjectAsync(admin.Id);
            await _factory.SeedTicketAsync(project.Id, admin.Id, assignedToId: agent.Id);

            var response = await admin.Client.PutAsJsonAsync($"/api/admin/users/{agent.Id}/role", new { role = 0 });

            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Null(await _factory.QueryAsync(db => db.Tickets.Select(t => t.AssignedToId).SingleAsync()));
        }
    }
}
