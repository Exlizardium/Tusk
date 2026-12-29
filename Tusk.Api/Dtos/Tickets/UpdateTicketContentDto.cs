using System.ComponentModel.DataAnnotations;
using Tusk.Api.Dtos.Attachments;

namespace Tusk.Api.Dtos.Tickets
{
    public class UpdateTicketContentDto
    {
        [Required(ErrorMessage = "Enter a title.")]
        [MaxLength(200, ErrorMessage = "Use at most 200 characters.")]
        public string Title { get; set; } = null!;

        [MaxLength(4000, ErrorMessage = "Use at most 4000 characters.")]
        public string? Description { get; set; }

        [Required]
        public int? Version { get; set; }

        [MaxLength(AttachmentDto.MaxPerItem, ErrorMessage = AttachmentDto.TooManyMessage)]
        public List<Guid>? AttachmentIds { get; set; }
    }
}
