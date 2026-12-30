using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Projects
{
    public class UpdateProjectDto
    {
        [Required(ErrorMessage = "Enter a name.")]
        [MaxLength(200, ErrorMessage = "Use at most 200 characters.")]
        public string Name { get; set; } = null!;

        [MaxLength(250, ErrorMessage = "Use at most 250 characters.")]
        public string? Description { get; set; }

        [Required]
        public int? Version { get; set; }
    }
}
