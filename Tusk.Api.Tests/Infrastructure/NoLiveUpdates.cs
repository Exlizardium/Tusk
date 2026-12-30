using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Tests.Infrastructure
{
    public sealed class NoLiveUpdates : ILiveUpdates
    {
        public Task TicketChangedAsync(int ticketId, string customerId) => Task.CompletedTask;
        public Task CommentsChangedAsync(int ticketId, string customerId) => Task.CompletedTask;
        public Task ProjectsChangedAsync() => Task.CompletedTask;
        public Task LabelsChangedAsync() => Task.CompletedTask;
        public Task RoleChangedAsync(string userId) => Task.CompletedTask;
    }
}
