using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Auth
{
    public class ResendConfirmationDto
    {
        [Required(ErrorMessage = "Enter your email.")]
        [EmailAddress(ErrorMessage = "That doesn't look like a valid email.")]
        [MaxLength(256, ErrorMessage = "That email is too long.")]
        public string Email { get; set; } = null!;
    }
}
