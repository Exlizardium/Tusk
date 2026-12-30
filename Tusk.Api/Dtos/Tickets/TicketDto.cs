using Tusk.Api.Dtos.Attachments;
using Tusk.Api.Dtos.Labels;
using Tusk.Api.Models.Enums;

namespace Tusk.Api.Dtos.Tickets
{
    public class TicketDto
    {
        public int Id { get; set; }
        public int Version { get; set; }

        public string Title { get; set; } = null!;
        public string? Description { get; set; }

        public TicketStatus Status { get; set; }
        public TicketPriority Priority { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }

        public DateTime? ClosedAt { get; set; }
        public string? ClosedById { get; set; }
        public string? ClosedByName { get; set; }
        public TicketCloseReason? CloseReason { get; set; }

        public string CustomerId { get; set; } = null!;
        public string CustomerName { get; set; } = null!;
        public string? AssignedToId { get; set; }
        public string? AssignedToName { get; set; }

        public int ProjectId { get; set; }
        public string ProjectName { get; set; } = null!;

        public List<LabelDto> Labels { get; set; } = [];
        public List<AttachmentDto> Attachments { get; set; } = [];
    }
}
