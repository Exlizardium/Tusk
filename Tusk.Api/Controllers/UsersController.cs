using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Data;
using Tusk.Api.Dtos.Tickets;

namespace Tusk.Api.Controllers
{
    [Route("api/users")]
    [ApiController]
    public class UsersController : ControllerBase
    {
        private static readonly string[] AssignableRoles = ["Agent", "Admin"];

        private readonly AppDbContext _context;

        public UsersController(AppDbContext context)
        {
            _context = context;
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpGet("assignable")]
        public async Task<IActionResult> GetAssignable()
        {
            var assignableIds =
                from userRole in _context.UserRoles
                join role in _context.Roles on userRole.RoleId equals role.Id
                where AssignableRoles.Contains(role.Name)
                select userRole.UserId;

            var users = await _context.Users
                .Where(u => assignableIds.Contains(u.Id))
                .OrderBy(u => u.FirstName)
                .ThenBy(u => u.LastName)
                .ThenBy(u => u.Id)
                .Select(u => new AssignableUserDto
                {
                    Id = u.Id,
                    FullName = (u.FirstName + " " + u.LastName).Trim(),
                    Email = u.Email
                })
                .ToListAsync();

            return Ok(users);
        }
    }
}
