using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Auth
{
    public class ResetPasswordDto
    {
        [Required]
        public string UserId { get; set; } = null!;

        [Required]
        public string Token { get; set; } = null!;

        [Required(ErrorMessage = "Enter a password.")]
        public string Password { get; set; } = null!;
    }
}
