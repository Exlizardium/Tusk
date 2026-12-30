using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Auth
{
    public class ConfirmEmailDto
    {
        [Required]
        public string UserId { get; set; } = null!;

        [Required]
        public string Token { get; set; } = null!;
    }
}
