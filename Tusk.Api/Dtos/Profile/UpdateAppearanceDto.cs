using System.ComponentModel.DataAnnotations;
using Tusk.Api.Models.Enums;

namespace Tusk.Api.Dtos.Profile
{
    public class UpdateAppearanceDto
    {
        [Required(ErrorMessage = "Choose a color theme.")]
        [EnumDataType(typeof(ColorTheme), ErrorMessage = "Choose a color theme.")]
        public ColorTheme? ColorTheme { get; set; }

        [Required(ErrorMessage = "Choose light, dark or automatic.")]
        [EnumDataType(typeof(ColorMode), ErrorMessage = "Choose light, dark or automatic.")]
        public ColorMode? ColorMode { get; set; }
    }
}
