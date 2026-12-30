using System.ComponentModel.DataAnnotations;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;

namespace Tusk.Api.Dtos.Labels
{
    public class SaveLabelDto
    {
        [Required(ErrorMessage = "Enter a name.")]
        [MaxLength(Label.MaxNameLength, ErrorMessage = "Use at most 30 characters.")]
        public string Name { get; set; } = null!;

        [Required(ErrorMessage = "Choose a color.")]
        [EnumDataType(typeof(LabelColor), ErrorMessage = "Choose a color.")]
        public LabelColor? Color { get; set; }
    }
}
