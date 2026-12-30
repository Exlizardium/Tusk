using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Profile
{
    public class ChangeEmailDto
    {
        [Required(ErrorMessage = "Enter your new email.")]
        [EmailAddress(ErrorMessage = "That doesn't look like a valid email.")]
        [MaxLength(256, ErrorMessage = "That email is too long.")]
        public string Email { get; set; } = null!;

        [Required(ErrorMessage = "Enter your current password.")]
        public string CurrentPassword { get; set; } = null!;
    }
}
