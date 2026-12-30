using Microsoft.AspNetCore.SignalR;
using Tusk.Api.Hubs;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class LiveUpdates : ILiveUpdates
    {
        private readonly IHubContext<LiveHub, ILiveClient> _hub;

        public LiveUpdates(IHubContext<LiveHub, ILiveClient> hub)
        {
            _hub = hub;
        }

        public Task TicketChangedAsync(int ticketId, string customerId) =>
            NotifyViewersAsync(customerId, client => client.TicketChanged(ticketId));

        public Task CommentsChangedAsync(int ticketId, string customerId) =>
            NotifyViewersAsync(customerId, client => client.CommentsChanged(ticketId));

        public Task ProjectsChangedAsync() => _hub.Clients.All.ProjectsChanged();

        public Task LabelsChangedAsync() => _hub.Clients.Group(LiveHub.StaffGroup).LabelsChanged();

        public Task RoleChangedAsync(string userId) => _hub.Clients.User(userId).RoleChanged();

        private Task NotifyViewersAsync(string customerId, Func<ILiveClient, Task> notify) =>
            Task.WhenAll(notify(_hub.Clients.Group(LiveHub.StaffGroup)), notify(_hub.Clients.User(customerId)));
    }
}
