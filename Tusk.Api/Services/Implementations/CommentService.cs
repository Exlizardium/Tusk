using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Data;
using Tusk.Api.Dtos.Attachments;
using Tusk.Api.Dtos.Comments;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class CommentService : ICommentService
    {
        private readonly AppDbContext _context;
        private readonly ILiveUpdates _live;

        public CommentService(AppDbContext context, ILiveUpdates live)
        {
            _context = context;
            _live = live;
        }

        private static readonly Expression<Func<Comment, CommentDto>> ToDtoExpression = comment => new CommentDto
        {
            Id = comment.Id,
            TicketId = comment.TicketId,
            UserId = comment.UserId,
            UserName = (comment.User.FirstName + " " + comment.User.LastName).Trim(),
            Message = comment.Message,
            CreatedAt = comment.CreatedAt,
            UpdatedAt = comment.UpdatedAt,
            Attachments = comment.Attachments
                .OrderBy(a => a.CreatedAt)
                .ThenBy(a => a.Id)
                .Select(a => new AttachmentDto { Id = a.Id, FileName = a.FileName, ContentType = a.ContentType, Size = a.Size })
                .ToList()
        };

        private async Task<CommentDto> ProjectCommentAsync(int commentId)
        {
            return await _context.Comments
                .Where(c => c.Id == commentId)
                .Select(ToDtoExpression)
                .FirstAsync();
        }

        private async Task<Comment?> LocateCommentAsync(int ticketId, int commentId)
        {
            return await _context.Comments
                .FirstOrDefaultAsync(c => c.Id == commentId && c.TicketId == ticketId);
        }

        public async Task<string?> GetTicketCustomerIdAsync(int ticketId)
        {
            return await _context.Tickets
                .Where(t => t.Id == ticketId)
                .Select(t => t.CustomerId)
                .FirstOrDefaultAsync();
        }

        public async Task<List<CommentDto>> GetCommentsForTicketAsync(int ticketId)
        {
            return await _context.Comments
                .Where(c => c.TicketId == ticketId)
                .OrderBy(c => c.CreatedAt)
                .ThenBy(c => c.Id)
                .Select(ToDtoExpression)
                .ToListAsync();
        }

        public async Task<CommentDto?> GetCommentAsync(int ticketId, int commentId)
        {
            return await _context.Comments
                .Where(c => c.Id == commentId && c.TicketId == ticketId)
                .Select(ToDtoExpression)
                .FirstOrDefaultAsync();
        }

        public async Task<CommentDto?> CreateCommentAsync(CreateCommentDto dto, string userId, int ticketId, bool takeTicket)
        {
            var customerId = await GetTicketCustomerIdAsync(ticketId);
            if (customerId == null)
            {
                return null;
            }

            var comment = new Comment
            {
                TicketId = ticketId,
                UserId = userId,
                Message = dto.Message ?? "",
                CreatedAt = DateTime.UtcNow,
                Attachments = await _context.Attachments
                    .Where(a => dto.AttachmentIds.Contains(a.Id))
                    .Where(AttachmentService.IsUnsentBy(userId))
                    .ToListAsync()
            };

            await using var transaction = await _context.Database.BeginTransactionAsync();

            _context.Comments.Add(comment);
            await _context.SaveChangesAsync();
            var wasTaken = takeTicket && await TakeTicketIfFreeAsync(ticketId, userId);

            await transaction.CommitAsync();

            await _live.CommentsChangedAsync(ticketId, customerId);
            if (wasTaken)
                await _live.TicketChangedAsync(ticketId, customerId);

            return await ProjectCommentAsync(comment.Id);
        }

        private async Task<bool> TakeTicketIfFreeAsync(int ticketId, string userId)
        {
            var taken = await _context.Tickets
                .Where(t => t.Id == ticketId)
                .Where(t => t.AssignedToId == null && t.Status != TicketStatus.Closed && t.CustomerId != userId)
                .ExecuteUpdateAsync(ticket => ticket
                    .SetProperty(t => t.AssignedToId, userId)
                    .SetProperty(t => t.UpdatedAt, DateTime.UtcNow)
                    .SetProperty(t => t.Version, t => t.Version + 1));

            if (taken == 0) return false;

            _context.TicketChanges.Add(TicketChange.Create(ticketId, userId, TicketChangeType.Assignee, null, userId));

            var started = await _context.Tickets
                .Where(t => t.Id == ticketId && t.Status == TicketStatus.Open)
                .ExecuteUpdateAsync(ticket => ticket.SetProperty(t => t.Status, TicketStatus.InProgress));
            if (started > 0)
                _context.TicketChanges.Add(
                    TicketChange.Create(ticketId, userId, TicketChangeType.Status, TicketStatus.Open, TicketStatus.InProgress));

            await _context.SaveChangesAsync();
            return true;
        }

        public async Task<CommentDto?> UpdateCommentAsync(int ticketId, int commentId, UpdateCommentDto dto)
        {
            var comment = await LocateCommentAsync(ticketId, commentId);
            if (comment == null) return null;

            comment.Message = dto.Message ?? "";
            comment.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            await NotifyCommentsChangedAsync(ticketId);

            return await ProjectCommentAsync(comment.Id);
        }

        public async Task<bool> DeleteCommentAsync(int ticketId, int commentId)
        {
            var comment = await LocateCommentAsync(ticketId, commentId);
            if (comment == null) return false;

            _context.Comments.Remove(comment);
            await _context.SaveChangesAsync();
            await NotifyCommentsChangedAsync(ticketId);
            return true;
        }

        private async Task NotifyCommentsChangedAsync(int ticketId)
        {
            if (await GetTicketCustomerIdAsync(ticketId) is { } customerId)
                await _live.CommentsChangedAsync(ticketId, customerId);
        }
    }
}
