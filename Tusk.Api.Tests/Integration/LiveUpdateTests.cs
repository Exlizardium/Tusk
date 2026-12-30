using System.Collections.Concurrent;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR.Client;
using Tusk.Api.Dtos.Labels;
using Tusk.Api.Hubs;
using Tusk.Api.Models;
using Tusk.Api.Services.Implementations;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class LiveUpdateTests : IAsyncLifetime
    {
        private readonly TuskApiFactory _factory = new();
        private readonly List<Listener> _listeners = [];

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

        public async Task DisposeAsync()
        {
            foreach (var listener in _listeners) await listener.Connection.DisposeAsync();
            _factory.Dispose();
        }

        private sealed record Listener(HubConnection Connection, BlockingCollection<string> Received)
        {
            public string Next()
            {
                Assert.True(Received.TryTake(out var message, TimeSpan.FromSeconds(10)), "Nothing was received.");
                return message;
            }
        }

        private HubConnection Connect(string? token, bool asCookie = false) =>
            new HubConnectionBuilder()
                .WithUrl(new Uri(_factory.Server.BaseAddress, LiveHub.Path), options =>
                {
                    options.SkipNegotiation = true;
                    options.Transports = HttpTransportType.WebSockets;
                    options.WebSocketFactory = async (context, cancellationToken) =>
                    {
                        var client = _factory.Server.CreateWebSocketClient();
                        client.ConfigureRequest = request =>
                        {
                            if (token != null && asCookie)
                                request.Headers.Cookie = $"{SessionService.CookieName}={token}";
                            else if (token != null)
                                request.Headers.Authorization = $"Bearer {token}";
                        };
                        return await client.ConnectAsync(context.Uri, cancellationToken);
                    };
                })
                .Build();

        private static string TokenOf(TestUser user) => user.Client.DefaultRequestHeaders.Authorization!.Parameter!;

        private async Task<Listener> ListenAsync(TestUser user, bool asCookie = false)
        {
            var listener = new Listener(Connect(TokenOf(user), asCookie), []);
            _listeners.Add(listener);
            foreach (var name in new[] { nameof(ILiveClient.TicketChanged), nameof(ILiveClient.CommentsChanged) })
                listener.Connection.On<int>(name, id => listener.Received.Add($"{name} {id}"));
            foreach (var name in new[] { nameof(ILiveClient.ProjectsChanged), nameof(ILiveClient.LabelsChanged), nameof(ILiveClient.RoleChanged) })
                listener.Connection.On(name, () => listener.Received.Add(name));
            await listener.Connection.StartAsync();
            return listener;
        }

        private async Task RenameProjectAsync()
        {
            var response = await _admin.Client.PutAsJsonAsync($"/api/projects/{_project.Id}", new { name = "Renamed", version = 1 });
            response.EnsureSuccessStatusCode();
        }

        [Fact]
        public async Task Connecting_NeedsALogin()
        {
            await using var connection = Connect(token: null);

            await Assert.ThrowsAnyAsync<Exception>(() => connection.StartAsync());

            Assert.Equal(HubConnectionState.Disconnected, connection.State);
        }

        [Fact]
        public async Task Connecting_WorksWithTheLoginCookie()
        {
            var listener = await ListenAsync(_customer, asCookie: true);

            await RenameProjectAsync();

            Assert.Equal("ProjectsChanged", listener.Next());
        }

        public static TheoryData<string, string, object?> TicketActions => new()
        {
            { "PUT", "/content", new { title = "New", description = "New", version = 1 } },
            { "PUT", "/status", new { status = 1 } },
            { "PUT", "/priority", new { priority = 3 } },
            { "PUT", "/take", null },
            { "PUT", "/close", new { reason = 0 } },
            { "POST", "", new { title = "Another", description = "Text", priority = 1 } }
        };

        [Theory]
        [MemberData(nameof(TicketActions))]
        public async Task ChangingATicket_TellsStaff(string method, string action, object? body)
        {
            var staff = await ListenAsync(_agent);
            var path = $"/api/projects/{_project.Id}/tickets" + (method == "POST" ? "" : $"/{_ticket.Id}{action}");

            var response = await _admin.Client.SendAsync(new HttpRequestMessage(new HttpMethod(method), path)
            {
                Content = body == null ? null : JsonContent.Create(body)
            });

            response.EnsureSuccessStatusCode();
            Assert.Equal($"TicketChanged {(method == "POST" ? _ticket.Id + 1 : _ticket.Id)}", staff.Next());
        }

        [Fact]
        public async Task Customers_HearOnlyAboutTheirOwnTickets()
        {
            var other = await _factory.LoginAsNewUserAsync("Customer");
            var owner = await ListenAsync(_customer);
            var stranger = await ListenAsync(other);

            var take = await _agent.Client.PutAsync($"/api/projects/{_project.Id}/tickets/{_ticket.Id}/take", null);
            take.EnsureSuccessStatusCode();
            await RenameProjectAsync();

            Assert.Equal($"TicketChanged {_ticket.Id}", owner.Next());
            Assert.Equal("ProjectsChanged", owner.Next());
            Assert.Equal("ProjectsChanged", stranger.Next());
        }

        [Fact]
        public async Task Messages_TellTheCustomer_WhenWrittenEditedAndDeleted()
        {
            var owner = await ListenAsync(_customer);
            var url = $"/api/tickets/{_ticket.Id}/comments";

            var created = await _agent.Client.PostAsJsonAsync(url, new { message = "Hello" });
            created.EnsureSuccessStatusCode();
            Assert.Equal($"CommentsChanged {_ticket.Id}", owner.Next());
            Assert.Equal($"TicketChanged {_ticket.Id}", owner.Next());

            (await _agent.Client.PutAsJsonAsync(created.Headers.Location, new { message = "Hi" })).EnsureSuccessStatusCode();
            Assert.Equal($"CommentsChanged {_ticket.Id}", owner.Next());

            (await _agent.Client.DeleteAsync(created.Headers.Location)).EnsureSuccessStatusCode();
            Assert.Equal($"CommentsChanged {_ticket.Id}", owner.Next());
            Assert.Empty(owner.Received);
        }

        [Fact]
        public async Task Demotion_TellsThatPerson_AndStaffThatTheirTicketsAreFree()
        {
            var mine = await _factory.SeedTicketAsync(_project.Id, _customer.Id, "Mine", _agent.Id);
            var agent = await ListenAsync(_agent);
            var admin = await ListenAsync(_admin);

            var response = await _admin.Client.PutAsJsonAsync($"/api/admin/users/{_agent.Id}/role", new { role = 0 });

            response.EnsureSuccessStatusCode();
            Assert.Equal("RoleChanged", agent.Next());
            Assert.Equal($"TicketChanged {mine.Id}", admin.Next());
        }

        [Fact]
        public async Task ChangingLabels_TellsStaffOnly()
        {
            var staff = await ListenAsync(_agent);
            var customer = await ListenAsync(_customer);

            var created = await _admin.Client.PostAsJsonAsync("/api/labels", new { name = "Bug", color = 0 });
            var id = (await created.Content.ReadFromJsonAsync<LabelDto>())!.Id;
            Assert.Equal("LabelsChanged", staff.Next());
            (await _admin.Client.PutAsJsonAsync($"/api/labels/{id}", new { name = "Bugs", color = 0 })).EnsureSuccessStatusCode();
            Assert.Equal("LabelsChanged", staff.Next());
            (await _agent.Client.PutAsync($"/api/projects/{_project.Id}/tickets/{_ticket.Id}/labels/{id}", null)).EnsureSuccessStatusCode();
            Assert.Equal($"TicketChanged {_ticket.Id}", staff.Next());
            (await _admin.Client.DeleteAsync($"/api/labels/{id}")).EnsureSuccessStatusCode();
            Assert.Equal("LabelsChanged", staff.Next());

            await RenameProjectAsync();
            Assert.Equal($"TicketChanged {_ticket.Id}", customer.Next());
            Assert.Equal("ProjectsChanged", customer.Next());
        }

        [Fact]
        public async Task CreatingAndDeletingAProject_TellsEveryone()
        {
            var customer = await ListenAsync(_customer);

            (await _admin.Client.PostAsJsonAsync("/api/projects", new { name = "Beta" })).EnsureSuccessStatusCode();
            Assert.Equal("ProjectsChanged", customer.Next());

            (await _admin.Client.DeleteAsync($"/api/projects/{_project.Id}")).EnsureSuccessStatusCode();
            Assert.Equal("ProjectsChanged", customer.Next());
        }
    }
}
