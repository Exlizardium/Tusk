namespace Tusk.Api.Services.Interfaces
{
    public interface ILiveUpdates
    {
        Task TicketChangedAsync(int ticketId, string customerId);
        Task CommentsChangedAsync(int ticketId, string customerId);
        Task ProjectsChangedAsync();
        Task RoleChangedAsync(string userId);
    }
}
