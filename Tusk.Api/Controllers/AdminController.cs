using System.Data;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Data;
using Tusk.Api.Dtos.Admin;
using Tusk.Api.Dtos.Common;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Controllers
{
    [Route("api/admin")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminController : ControllerBase
    {
        public const IsolationLevel RoleChangeIsolationLevel = IsolationLevel.Serializable;

        private readonly UserManager<ApplicationUser> _userManager;
        private readonly RoleManager<IdentityRole> _roleManager;
        private readonly AppDbContext _context;
        private readonly IUploadLimitService _uploadLimits;
        private readonly ILiveUpdates _live;

        public AdminController(
            UserManager<ApplicationUser> userManager,
            RoleManager<IdentityRole> roleManager,
            AppDbContext context,
            IUploadLimitService uploadLimits,
            ILiveUpdates live)
        {
            _userManager = userManager;
            _roleManager = roleManager;
            _context = context;
            _uploadLimits = uploadLimits;
            _live = live;
        }

        [HttpPut("users/{userId}/role")]
        public async Task<IActionResult> SetRole(string userId, [FromBody] SetUserRoleDto dto)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null)
            {
                return NotFound("This user no longer exists.");
            }

            var roleName = dto.Role!.Value.ToString();

            var role = await _roleManager.FindByNameAsync(roleName);
            if (role == null)
            {
                return NotFound("Role not found");
            }

            await using var transaction = await _context.Database.BeginTransactionAsync(RoleChangeIsolationLevel);

            var currentRoles = await _userManager.GetRolesAsync(user);

            if (currentRoles.Contains("Admin") && roleName != "Admin"
                && (await _userManager.GetUsersInRoleAsync("Admin")).Count == 1)
            {
                return Conflict("This is the only admin. Make someone else an admin first.");
            }

            var removed = await _userManager.RemoveFromRolesAsync(user, currentRoles);
            if (!removed.Succeeded)
            {
                return BadRequest(removed.Errors);
            }

            var added = await _userManager.AddToRoleAsync(user, roleName);
            if (!added.Succeeded)
            {
                return BadRequest(added.Errors);
            }

            var returnedTickets = dto.Role == RoleType.Customer ? await ReturnTicketsToQueueAsync(userId) : [];

            await transaction.CommitAsync();

            await _live.RoleChangedAsync(userId);
            foreach (var ticket in returnedTickets)
                await _live.TicketChangedAsync(ticket.Id, ticket.CustomerId);

            return Ok(new UserWithRoleDto
            {
                Id = user.Id,
                FullName = $"{user.FirstName} {user.LastName}".Trim(),
                Email = user.Email!,
                Role = dto.Role
            });
        }

        [HttpGet("upload-usage")]
        public async Task<IActionResult> GetUsersAtUploadLimit()
        {
            return Ok(await _uploadLimits.GetUsersAtLimitAsync());
        }

        [HttpPut("users/{userId}/double-upload-limit")]
        public async Task<IActionResult> DoubleUploadLimit(string userId)
        {
            var usage = await _uploadLimits.DoubleLimitAsync(userId);
            return usage == null ? NotFound("This user no longer exists.") : Ok(usage);
        }

        private async Task<List<Ticket>> ReturnTicketsToQueueAsync(string userId)
        {
            var assigned = _context.Tickets.Where(t => t.AssignedToId == userId && t.Status != TicketStatus.Closed);
            var tickets = await assigned.AsNoTracking().ToListAsync();

            await assigned
                .ExecuteUpdateAsync(ticket => ticket
                    .SetProperty(t => t.AssignedToId, (string?)null)
                    .SetProperty(t => t.UpdatedAt, DateTime.UtcNow)
                    .SetProperty(t => t.Version, t => t.Version + 1));

            var changedById = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
            _context.TicketChanges.AddRange(tickets.Select(t =>
                TicketChange.Create(t.Id, changedById, TicketChangeType.Assignee, userId, null)));
            await _context.SaveChangesAsync();

            return tickets;
        }

        private IQueryable<ApplicationUser> FindUsers(UserQueryParams query)
        {
            var users = _userManager.Users;

            if (!string.IsNullOrWhiteSpace(query.Search))
            {
                var search = query.Search.Trim().ToLowerInvariant();
                users = users.Where(u =>
                    (u.FirstName + " " + u.LastName).ToLower().Contains(search) || u.Email!.ToLower().Contains(search));
            }

            if (query.Role is { } role)
            {
                var roleName = role.ToString();
                var higherRoleNames = Enum.GetValues<RoleType>().Where(r => r > role).Select(r => r.ToString()).ToList();
                users = users.Where(u =>
                    UserIdsInRoles(new List<string> { roleName }).Contains(u.Id)
                    && !UserIdsInRoles(higherRoleNames).Contains(u.Id));
            }

            return users;
        }

        private IQueryable<string> UserIdsInRoles(List<string> roleNames) =>
            from userRole in _context.UserRoles
            join role in _context.Roles on userRole.RoleId equals role.Id
            where roleNames.Contains(role.Name!)
            select userRole.UserId;

        [HttpGet("users-with-roles")]
        public async Task<IActionResult> GetUsersWithRoles([FromQuery] UserQueryParams query)
        {
            var page = Math.Max(1, query.Page);
            var pageSize = Math.Clamp(query.PageSize, 1, 100);

            var matches = FindUsers(query);
            var totalCount = await matches.CountAsync();

            var users = await matches
                .OrderBy(u => u.Email)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var userIds = users.Select(u => u.Id).ToList();

            var highestRoleByUserId = (await _context.UserRoles
                    .Where(ur => userIds.Contains(ur.UserId))
                    .Join(_context.Roles,
                        ur => ur.RoleId,
                        r => r.Id,
                        (ur, r) => new { ur.UserId, RoleName = r.Name! })
                    .ToListAsync())
                .GroupBy(x => x.UserId)
                .ToDictionary(g => g.Key, g => g.Select(x => Enum.Parse<RoleType>(x.RoleName)).Max());

            var usersWithRoles = users.Select(user => new UserWithRoleDto
            {
                Id = user.Id,
                FullName = $"{user.FirstName} {user.LastName}".Trim(),
                Email = user.Email!,
                Role = highestRoleByUserId.TryGetValue(user.Id, out var role) ? role : null
            }).ToList();

            var result = new PagedResultDto<UserWithRoleDto>
            {
                Items = usersWithRoles,
                Page = page,
                PageSize = pageSize,
                TotalCount = totalCount
            };

            return Ok(result);
        }
    }
}