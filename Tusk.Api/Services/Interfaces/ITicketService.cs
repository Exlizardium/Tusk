using Tusk.Api.Dtos.Common;
using Tusk.Api.Dtos.Tickets;

namespace Tusk.Api.Services.Interfaces
{
    public interface ITicketService
    {
        Task<TicketDto> CreateTicketAsync(int projectId, CreateTicketDto dto, string userId);
        Task<PagedResultDto<TicketDto>> GetAllTicketsAsync(int projectId, TicketQueryParams query, string? customerId);
        Task<TicketDto?> GetTicketByIdAsync(int projectId, int ticketId);

        Task<TicketDto?> UpdateTicketContentAsync(int projectId, int ticketId, string userId, UpdateTicketContentDto dto);
        Task<TicketDto?> UpdateTicketStatusAsync(int projectId, int ticketId, UpdateTicketStatusDto dto);
        Task<TicketDto?> UpdateTicketPriorityAsync(int projectId, int ticketId, UpdateTicketPriorityDto dto);

        Task<TicketDto?> AssignTicketAsync(int projectId, int ticketId, int expectedVersion, AssignTicketDto dto);
        Task<TicketDto?> TakeTicketAsync(int projectId, int ticketId, int expectedVersion, string userId);
        Task<TicketDto?> UnassignTicketAsync(int projectId, int ticketId, int expectedVersion);

        Task<TicketDto?> CloseTicketAsync(int projectId, int ticketId, string closedById, CloseTicketDto dto);
        Task<TicketDto?> ReopenTicketAsync(int projectId, int ticketId);

        Task<PagedResultDto<TicketDto>> GetQueueAsync(TicketQueryParams query);
        Task<PagedResultDto<TicketDto>> GetMyTicketsAsync(string userId, TicketQueryParams query);
        Task<PagedResultDto<TicketDto>> GetAssignedTicketsAsync(string userId, TicketQueryParams query);
    }
}
