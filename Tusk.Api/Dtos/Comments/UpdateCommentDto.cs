using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Comments
{
    public class UpdateCommentDto
    {
        [MaxLength(4000, ErrorMessage = "Use at most 4000 characters.")]
        public string? Message { get; set; }
    }
}
