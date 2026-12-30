using Microsoft.EntityFrameworkCore;
using Tusk.Api.Data;
using Tusk.Api.Dtos.Admin;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class UploadLimitService : IUploadLimitService
    {
        private readonly AppDbContext _context;

        public UploadLimitService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<bool> LockAndCheckAsync(string userId, long newBytes, CancellationToken cancellationToken)
        {
            await LockUserRowAsync(userId, cancellationToken);

            var usage = await QueryUsage().SingleAsync(u => u.UserId == userId, cancellationToken);
            return usage.UsedBytes + newBytes <= usage.LimitBytes;
        }

        public async Task<List<UploadUsageDto>> GetUsersAtLimitAsync()
        {
            return await QueryUsage()
                .Where(u => u.UsedBytes > UploadLimits.NearlyUsedUp || u.DoubledUntil != null)
                .OrderByDescending(u => u.UsedBytes)
                .ThenBy(u => u.Email)
                .ToListAsync();
        }

        public async Task<UploadUsageDto?> DoubleLimitAsync(string userId)
        {
            var doubledUntil = DateTime.UtcNow + UploadLimits.Day;
            await _context.Users
                .Where(u => u.Id == userId)
                .ExecuteUpdateAsync(user => user.SetProperty(u => u.UploadLimitDoubledUntil, doubledUntil));

            return await QueryUsage().SingleOrDefaultAsync(u => u.UserId == userId);
        }

        private Task LockUserRowAsync(string userId, CancellationToken cancellationToken) =>
            _context.Users
                .Where(u => u.Id == userId)
                .ExecuteUpdateAsync(
                    user => user.SetProperty(u => u.UploadLimitDoubledUntil, u => u.UploadLimitDoubledUntil),
                    cancellationToken);

        private IQueryable<UploadUsageDto> QueryUsage()
        {
            var now = DateTime.UtcNow;
            var dayAgo = now - UploadLimits.Day;

            return _context.Users.Select(u => new UploadUsageDto
            {
                UserId = u.Id,
                FullName = (u.FirstName + " " + u.LastName).Trim(),
                Email = u.Email!,
                UsedBytes = _context.Attachments
                    .Where(a => a.UploadedById == u.Id && a.CreatedAt > dayAgo)
                    .Sum(a => a.Size),
                LimitBytes = u.UploadLimitDoubledUntil > now ? UploadLimits.DoubledPerDay : UploadLimits.PerDay,
                DoubledUntil = u.UploadLimitDoubledUntil > now ? u.UploadLimitDoubledUntil : null
            });
        }
    }
}
