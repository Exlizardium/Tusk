using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Data;
using Tusk.Api.Dtos.Attachments;
using Tusk.Api.Models;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class AttachmentService : IAttachmentService
    {
        private readonly AppDbContext _context;
        private readonly IFileStorage _storage;
        private readonly IUploadLimitService _uploadLimits;
        private readonly ILogger<AttachmentService> _logger;

        public AttachmentService(AppDbContext context, IFileStorage storage, IUploadLimitService uploadLimits, ILogger<AttachmentService> logger)
        {
            _context = context;
            _storage = storage;
            _uploadLimits = uploadLimits;
            _logger = logger;
        }

        public static Expression<Func<Attachment, bool>> IsUnsentBy(string userId) =>
            a => a.TicketId == null && a.CommentId == null && a.UploadedById == userId;

        public async Task<AttachmentDto?> SaveAsync(
            string fileName, string contentType, IFormFile file, string userId, CancellationToken cancellationToken)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            if (!await _uploadLimits.LockAndCheckAsync(userId, file.Length, cancellationToken))
                return null;

            var attachment = new Attachment
            {
                Id = Guid.CreateVersion7(),
                FileName = fileName,
                ContentType = contentType,
                Size = file.Length,
                CreatedAt = DateTime.UtcNow,
                UploadedById = userId
            };

            await using (var content = file.OpenReadStream())
            {
                await _storage.SaveAsync(attachment.Id, content, cancellationToken);
            }

            _context.Attachments.Add(attachment);
            await _context.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            return new AttachmentDto
            {
                Id = attachment.Id,
                FileName = attachment.FileName,
                ContentType = attachment.ContentType,
                Size = attachment.Size
            };
        }

        public async Task<AttachmentAccess?> GetAccessAsync(Guid id)
        {
            return await _context.Attachments
                .Where(a => a.Id == id)
                .Select(a => new AttachmentAccess(
                    a.FileName,
                    a.ContentType,
                    a.UploadedById,
                    a.TicketId != null ? a.Ticket!.CustomerId : a.CommentId != null ? a.Comment!.Ticket.CustomerId : null))
                .FirstOrDefaultAsync();
        }

        public Stream? OpenRead(Guid id) => _storage.OpenRead(id);

        public async Task<bool> DeleteUnsentAsync(Guid id, string userId)
        {
            var deleted = await _context.Attachments
                .Where(a => a.Id == id)
                .Where(IsUnsentBy(userId))
                .ExecuteDeleteAsync();
            if (deleted == 0) return false;

            DeleteFile(id);
            return true;
        }

        public async Task<bool> AreAvailableAsync(IReadOnlyCollection<Guid> ids, string userId, int? ticketId = null)
        {
            if (ids.Count == 0) return true;

            var available = await _context.Attachments
                .Where(a => ids.Contains(a.Id))
                .CountAsync(a => (a.TicketId == null && a.CommentId == null && a.UploadedById == userId)
                    || (ticketId != null && a.TicketId == ticketId));
            return available == ids.Distinct().Count();
        }

        public void DeleteFiles(IEnumerable<AttachmentDto> attachments)
        {
            foreach (var attachment in attachments)
            {
                DeleteFile(attachment.Id);
            }
        }

        public async Task CleanUpAsync(DateTime olderThan, CancellationToken cancellationToken)
        {
            await _context.Attachments
                .Where(a => a.TicketId == null && a.CommentId == null && a.CreatedAt < olderThan)
                .ExecuteDeleteAsync(cancellationToken);

            foreach (var ids in _storage.GetIdsSavedBefore(olderThan).Chunk(500))
            {
                var used = await _context.Attachments
                    .Where(a => ids.Contains(a.Id))
                    .Select(a => a.Id)
                    .ToListAsync(cancellationToken);

                foreach (var id in ids.Except(used))
                {
                    DeleteFile(id);
                }
            }
        }

        private void DeleteFile(Guid id)
        {
            try
            {
                _storage.Delete(id);
            }
            catch (Exception exception) when (exception is IOException or UnauthorizedAccessException)
            {
                _logger.LogWarning(exception, "Could not delete attachment file {AttachmentId}; the next cleanup will retry", id);
            }
        }
    }
}
