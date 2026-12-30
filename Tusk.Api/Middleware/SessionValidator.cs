using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Data;

namespace Tusk.Api.Middleware
{
    public static class SessionValidator
    {
        public const string SecurityStampClaim = "security_stamp";

        public static async Task ValidateAsync(TokenValidatedContext context)
        {
            var identity = (ClaimsIdentity)context.Principal!.Identity!;
            var userId = identity.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();

            var user = await db.Users
                .Where(u => u.Id == userId)
                .Select(u => new
                {
                    u.SecurityStamp,
                    Roles = (from userRole in db.UserRoles
                             join role in db.Roles on userRole.RoleId equals role.Id
                             where userRole.UserId == u.Id
                             select role.Name!).ToList()
                })
                .SingleOrDefaultAsync(context.HttpContext.RequestAborted);

            if (user?.SecurityStamp == null || user.SecurityStamp != identity.FindFirst(SecurityStampClaim)?.Value)
            {
                context.Fail("The session is no longer valid.");
                return;
            }

            foreach (var claim in identity.FindAll(identity.RoleClaimType).ToList())
                identity.RemoveClaim(claim);

            foreach (var role in user.Roles)
                identity.AddClaim(new Claim(identity.RoleClaimType, role));
        }
    }
}
