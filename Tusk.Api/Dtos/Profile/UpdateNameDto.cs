using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Profile
{
    public class UpdateNameDto
    {
        [Required(ErrorMessage = "Enter your first name.")]
        [MaxLength(100, ErrorMessage = "Use at most 100 characters.")]
        public string FirstName { get; set; } = null!;

        [Required(ErrorMessage = "Enter your last name.")]
        [MaxLength(100, ErrorMessage = "Use at most 100 characters.")]
        public string LastName { get; set; } = null!;
    }
}
