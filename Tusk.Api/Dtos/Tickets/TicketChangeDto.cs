using Tusk.Api.Models.Enums;

namespace Tusk.Api.Dtos.Tickets
{
    public class TicketChangeDto
    {
        public int Id { get; set; }
        public TicketChangeType Type { get; set; }
        public DateTime CreatedAt { get; set; }
        public string UserId { get; set; } = null!;
        public string UserName { get; set; } = null!;
        public string? From { get; set; }
        public string? FromName { get; set; }
        public string? To { get; set; }
        public string? ToName { get; set; }
    }
}
