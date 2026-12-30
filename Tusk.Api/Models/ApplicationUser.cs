using Microsoft.AspNetCore.Identity;
using Tusk.Api.Models.Enums;

namespace Tusk.Api.Models
{
    public class ApplicationUser : IdentityUser
    {
        public string FirstName { get; set; } = null!;
        public string LastName { get; set; } = null!;
        public DateTime? UploadLimitDoubledUntil { get; set; }
        public ColorTheme ColorTheme { get; set; }
        public ColorMode ColorMode { get; set; }
    }
}
