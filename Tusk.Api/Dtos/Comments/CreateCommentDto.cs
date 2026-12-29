using System.ComponentModel.DataAnnotations;
using Tusk.Api.Models;

namespace Tusk.Api.Dtos.Comments
{
    public class CreateCommentDto
    {
        [Required(ErrorMessage = "Enter a message.")]
        [MaxLength(4000, ErrorMessage = "Use at most 4000 characters.")]
        public string Message { get; set; } = null!;
    }
}
