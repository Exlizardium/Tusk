using System.ComponentModel.DataAnnotations;
using Tusk.Api.Dtos.Attachments;

namespace Tusk.Api.Dtos.Comments
{
    public class CreateCommentDto : IValidatableObject
    {
        [MaxLength(4000, ErrorMessage = "Use at most 4000 characters.")]
        public string? Message { get; set; }

        [MaxLength(AttachmentDto.MaxPerItem, ErrorMessage = AttachmentDto.TooManyMessage)]
        public List<Guid> AttachmentIds { get; set; } = [];

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(Message) && AttachmentIds.Count == 0)
                yield return new ValidationResult("Enter a message.", [nameof(Message)]);
        }
    }
}
