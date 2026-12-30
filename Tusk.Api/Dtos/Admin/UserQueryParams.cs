using Tusk.Api.Models.Enums;

namespace Tusk.Api.Dtos.Admin
{
    public class UserQueryParams
    {
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 20;

        public string? Search { get; set; }
        public RoleType? Role { get; set; }
    }
}
