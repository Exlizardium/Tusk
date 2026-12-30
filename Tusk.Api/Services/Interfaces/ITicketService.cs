using Tusk.Api.Dtos.Common;
using Tusk.Api.Dtos.Tickets;

namespace Tusk.Api.Services.Interfaces
{
    public interface ITicketService
    {
        Task<TicketDto> CreateTicketAsync(int projectId, CreateTicketDto dto, string userId);
        Task<PagedResultDto<TicketDto>> GetAllTicketsAsync(int projectId, TicketQueryParams query, string? customerId);
        Task<TicketDto?> GetTicketByIdAsync(int projectId, int ticketId);
        Task<List<TicketChangeDto>?> GetTicketHistoryAsync(int projectId, int ticketId);

        Task<TicketDto?> UpdateTicketContentAsync(int projectId, int ticketId, string userId, UpdateTicketContentDto dto);
        Task<TicketDto?> UpdateTicketStatusAsync(int projectId, int ticketId, string userId, UpdateTicketStatusDto dto);
        Task<TicketDto?> UpdateTicketPriorityAsync(int projectId, int ticketId, string userId, UpdateTicketPriorityDto dto);

        Task<TicketDto?> AddLabelAsync(int projectId, int ticketId, int labelId, string userId);
        Task<TicketDto?> RemoveLabelAsync(int projectId, int ticketId, int labelId, string userId);

        Task<TicketDto?> AssignTicketAsync(int projectId, int ticketId, int expectedVersion, string userId, AssignTicketDto dto);
        Task<TicketDto?> TakeTicketAsync(int projectId, int ticketId, int expectedVersion, string userId);
        Task<TicketDto?> UnassignTicketAsync(int projectId, int ticketId, int expectedVersion, string userId);

        Task<TicketDto?> CloseTicketAsync(int projectId, int ticketId, string closedById, CloseTicketDto dto);
        Task<TicketDto?> ReopenTicketAsync(int projectId, int ticketId, string userId);

        Task<PagedResultDto<TicketDto>> GetQueueAsync(TicketQueryParams query);
        Task<PagedResultDto<TicketDto>> GetMyTicketsAsync(string userId, TicketQueryParams query);
        Task<PagedResultDto<TicketDto>> GetAssignedTicketsAsync(string userId, TicketQueryParams query);
    }
}
