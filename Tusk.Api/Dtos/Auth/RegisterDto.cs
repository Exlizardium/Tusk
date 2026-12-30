using System.ComponentModel.DataAnnotations;
using Tusk.Api.Dtos.Common;

namespace Tusk.Api.Dtos.Auth
{
    public class RegisterDto
    {
        [Required(ErrorMessage = "Enter your first name.")]
        [MaxLength(100, ErrorMessage = "Use at most 100 characters.")]
        public string FirstName { get; set; } = null!;

        [Required(ErrorMessage = "Enter your last name.")]
        [MaxLength(100, ErrorMessage = "Use at most 100 characters.")]
        public string LastName { get; set; } = null!;

        [Required(ErrorMessage = "Enter your email.")]
        [EmailAddress(ErrorMessage = "That doesn't look like a valid email.")]
        [EmailCharacters]
        [MaxLength(256, ErrorMessage = "That email is too long.")]
        public string Email { get; set; } = null!;

        [Required(ErrorMessage = "Enter a password.")]
        public string Password { get; set; } = null!;
    }
}
