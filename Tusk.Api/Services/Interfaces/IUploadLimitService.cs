using Tusk.Api.Dtos.Admin;

namespace Tusk.Api.Services.Interfaces
{
    public interface IUploadLimitService
    {
        Task<bool> LockAndCheckAsync(string userId, long newBytes, CancellationToken cancellationToken);
        Task<List<UploadUsageDto>> GetUsersAtLimitAsync();
        Task<UploadUsageDto?> DoubleLimitAsync(string userId);
    }
}
