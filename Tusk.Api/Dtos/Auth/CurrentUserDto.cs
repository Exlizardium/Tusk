using Tusk.Api.Dtos.Admin;
using Tusk.Api.Models.Enums;

namespace Tusk.Api.Dtos.Auth
{
    public class CurrentUserDto : UserWithRoleDto
    {
        public ColorTheme ColorTheme { get; set; }
        public ColorMode ColorMode { get; set; }
    }
}
