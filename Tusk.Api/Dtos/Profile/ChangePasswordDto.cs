using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Profile
{
    public class ChangePasswordDto
    {
        [Required(ErrorMessage = "Enter your current password.")]
        public string CurrentPassword { get; set; } = null!;

        [Required(ErrorMessage = "Enter a password.")]
        public string NewPassword { get; set; } = null!;
    }
}
