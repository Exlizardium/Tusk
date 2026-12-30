namespace Tusk.Api.Hubs
{
    public interface ILiveClient
    {
        Task TicketChanged(int ticketId);
        Task CommentsChanged(int ticketId);
        Task ProjectsChanged();
        Task LabelsChanged();
        Task RoleChanged();
    }
}
