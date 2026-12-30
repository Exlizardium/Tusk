using Tusk.Api.Dtos.Attachments;

namespace Tusk.Api.Services.Interfaces
{
    public interface IAttachmentService
    {
        Task<AttachmentDto?> SaveAsync(string fileName, string contentType, IFormFile file, string userId, CancellationToken cancellationToken);
        Task<AttachmentAccess?> GetAccessAsync(Guid id);
        Stream? OpenRead(Guid id);
        Task<bool> DeleteUnsentAsync(Guid id, string userId);
        Task<bool> AreAvailableAsync(IReadOnlyCollection<Guid> ids, string userId, int? ticketId = null);
        void DeleteFiles(IEnumerable<AttachmentDto> attachments);
        Task CleanUpAsync(DateTime olderThan, CancellationToken cancellationToken);
    }

    public sealed record AttachmentAccess(string FileName, string ContentType, string UploadedById, string? TicketCustomerId);
}
