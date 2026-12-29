using System.ComponentModel.DataAnnotations;
using Tusk.Api.Dtos.Attachments;
using Tusk.Api.Models.Enums;

namespace Tusk.Api.Dtos.Tickets
{
    public class CreateTicketDto
    {
        [Required(ErrorMessage = "Enter a title.")]
        [MaxLength(200, ErrorMessage = "Use at most 200 characters.")]
        public string Title { get; set; } = null!;

        [MaxLength(4000, ErrorMessage = "Use at most 4000 characters.")]
        public string? Description { get; set; }

        [Required(ErrorMessage = "Choose a priority.")]
        [EnumDataType(typeof(TicketPriority), ErrorMessage = "Choose a priority.")]
        public TicketPriority? Priority { get; set; }

        [MaxLength(AttachmentDto.MaxPerItem, ErrorMessage = AttachmentDto.TooManyMessage)]
        public List<Guid> AttachmentIds { get; set; } = [];
    }
}
