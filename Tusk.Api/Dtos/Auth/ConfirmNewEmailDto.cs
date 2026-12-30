using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Auth
{
    public class ConfirmNewEmailDto
    {
        [Required]
        public string UserId { get; set; } = null!;

        [Required]
        public string Email { get; set; } = null!;

        [Required]
        public string Token { get; set; } = null!;
    }
}
