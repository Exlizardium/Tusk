using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Tusk.Api.Controllers;
using Tusk.Api.Data;
using Tusk.Api.Dtos.Attachments;
using Tusk.Api.Dtos.Common;
using Tusk.Api.Dtos.Labels;
using Tusk.Api.Dtos.Tickets;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class TicketService : ITicketService
    {
        private readonly AppDbContext _context;
        private readonly ILiveUpdates _live;

        public TicketService(AppDbContext context, ILiveUpdates live)
        {
            _context = context;
            _live = live;
        }

        private async Task<Ticket?> LocateTicketAsync(int projectId, int ticketId)
        {
            var ticket = await _context.Tickets
                .FirstOrDefaultAsync(t => t.Id == ticketId && t.ProjectId == projectId);
            if (ticket == null) return null;
            return ticket;
        }

        private static readonly Expression<Func<Ticket, TicketDto>> ToDtoExpression = ticket => new TicketDto
        {
            Id = ticket.Id,
            Version = ticket.Version,
            Title = ticket.Title,
            Description = ticket.Description,
            Priority = ticket.Priority,
            Status = ticket.Status,
            CreatedAt = ticket.CreatedAt,
            UpdatedAt = ticket.UpdatedAt,
            ClosedAt = ticket.ClosedAt,
            ClosedById = ticket.ClosedById,
            ClosedByName = ticket.ClosedById == null ? null : (ticket.ClosedBy!.FirstName + " " + ticket.ClosedBy.LastName).Trim(),
            CloseReason = ticket.CloseReason,
            CustomerId = ticket.CustomerId,
            CustomerName = (ticket.Customer.FirstName + " " + ticket.Customer.LastName).Trim(),
            AssignedToId = ticket.AssignedToId,
            AssignedToName = ticket.AssignedToId == null ? null : (ticket.AssignedTo!.FirstName + " " + ticket.AssignedTo.LastName).Trim(),
            ProjectId = ticket.ProjectId,
            ProjectName = ticket.Project.Name,
            Labels = ticket.Labels
                .OrderBy(l => l.NormalizedName)
                .Select(l => new LabelDto { Id = l.Id, Name = l.Name, Color = l.Color })
                .ToList(),
            Attachments = ticket.Attachments
                .OrderBy(a => a.CreatedAt)
                .ThenBy(a => a.Id)
                .Select(a => new AttachmentDto { Id = a.Id, FileName = a.FileName, ContentType = a.ContentType, Size = a.Size })
                .ToList()
        };

        private async Task<TicketDto> SaveAsync(Ticket ticket, string userId)
        {
            if (_context.Entry(ticket).State != EntityState.Added)
                _context.TicketChanges.AddRange(FindChanges(ticket, userId));

            await _context.SaveChangesAsync();
            await _live.TicketChangedAsync(ticket.Id, ticket.CustomerId);

            return await _context.Tickets
                .Where(t => t.Id == ticket.Id)
                .Select(ToDtoExpression)
                .FirstAsync();
        }

        private List<TicketChange> FindChanges(Ticket ticket, string userId)
        {
            var before = (Ticket)_context.Entry(ticket).OriginalValues.ToObject();
            var changes = new List<TicketChange>();

            if (before.Title != ticket.Title)
                Add(TicketChangeType.Title, before.Title, ticket.Title);

            if ((before.Description ?? "") != (ticket.Description ?? ""))
                Add<string?>(TicketChangeType.Description, null, null);

            if (_context.ChangeTracker.Entries<Attachment>().Any(a => a.State != EntityState.Unchanged))
                Add<string?>(TicketChangeType.Files, null, null);

            if (before.AssignedToId != ticket.AssignedToId)
                Add(TicketChangeType.Assignee, before.AssignedToId, ticket.AssignedToId);

            if (before.Priority != ticket.Priority)
                Add(TicketChangeType.Priority, before.Priority, ticket.Priority);

            if (before.Status != ticket.Status)
            {
                if (ticket.Status == TicketStatus.Closed)
                    Add(TicketChangeType.Closed, null, ticket.CloseReason);
                else if (before.Status == TicketStatus.Closed)
                    Add<string?>(TicketChangeType.Reopened, null, null);
                else
                    Add(TicketChangeType.Status, before.Status, ticket.Status);
            }

            return changes;

            void Add<T>(TicketChangeType type, T from, T to) =>
                changes.Add(TicketChange.Create(ticket.Id, userId, type, from, to));
        }

        public async Task<TicketDto> CreateTicketAsync(int projectId, CreateTicketDto dto, string customerId)
        {
            var projectExists = await _context.Projects
                .AnyAsync(p => p.Id == projectId);

            if (!projectExists)
                throw new KeyNotFoundException("Project not found");

            var ticket = new Ticket
            {
                Title = dto.Title,
                Description = dto.Description,
                Priority = dto.Priority!.Value,
                Status = TicketStatus.Open,
                CreatedAt = DateTime.UtcNow,
                CustomerId = customerId,
                ProjectId = projectId,
                Attachments = await _context.Attachments
                    .Where(a => dto.AttachmentIds.Contains(a.Id))
                    .Where(AttachmentService.IsUnsentBy(customerId))
                    .ToListAsync()
            };

            _context.Tickets.Add(ticket);

            return await SaveAsync(ticket, customerId);
        }

        private static IQueryable<Ticket> Sort(IQueryable<Ticket> source, TicketQueryParams query, bool oldestFirst)
        {
            if (query.SortBy == TicketSortColumn.Created)
                oldestFirst = !query.Descending;

            var sorted = query.SortBy switch
            {
                TicketSortColumn.Title => SortBy(t => t.Title),
                TicketSortColumn.Status => SortBy(t => t.Status),
                TicketSortColumn.Priority => SortBy(t => t.Priority),
                TicketSortColumn.Project => SortBy(t => t.Project.Name),
                TicketSortColumn.Customer => SortBy(t => t.Customer.FirstName + " " + t.Customer.LastName),
                TicketSortColumn.AssignedTo => SortByAssignee(),
                _ => null
            };

            if (sorted == null)
                return oldestFirst
                    ? source.OrderBy(t => t.CreatedAt).ThenBy(t => t.Id)
                    : source.OrderByDescending(t => t.CreatedAt).ThenByDescending(t => t.Id);

            return oldestFirst
                ? sorted.ThenBy(t => t.CreatedAt).ThenBy(t => t.Id)
                : sorted.ThenByDescending(t => t.CreatedAt).ThenByDescending(t => t.Id);

            IOrderedQueryable<Ticket> SortBy<TKey>(Expression<Func<Ticket, TKey>> key) =>
                query.Descending ? source.OrderByDescending(key) : source.OrderBy(key);

            IOrderedQueryable<Ticket> SortByAssignee()
            {
                var unassignedLast = source.OrderBy(t => t.AssignedToId == null);
                return query.Descending
                    ? unassignedLast.ThenByDescending(t => t.AssignedTo!.FirstName + " " + t.AssignedTo.LastName)
                    : unassignedLast.ThenBy(t => t.AssignedTo!.FirstName + " " + t.AssignedTo.LastName);
            }
        }

        private static async Task<PagedResultDto<TicketDto>> ToPagedResultAsync(
            IQueryable<Ticket> source, TicketQueryParams query, bool oldestFirst = false)
        {
            var page = Math.Max(1, query.Page);
            var pageSize = Math.Clamp(query.PageSize, 1, 100);

            if (query.Status.HasValue)
                source = source.Where(t => t.Status == query.Status.Value);

            if (query.Priority.HasValue)
                source = source.Where(t => t.Priority == query.Priority.Value);

            if (!string.IsNullOrEmpty(query.AssignedToId))
                source = source.Where(t => t.AssignedToId == query.AssignedToId);

            if (query.LabelId.HasValue)
                source = source.Where(t => t.Labels.Any(l => l.Id == query.LabelId.Value));

            if (query.Unassigned)
                source = source.Where(t => t.AssignedToId == null);

            if (query.ExcludeClosed)
                source = source.Where(t => t.Status != TicketStatus.Closed);

            var totalCount = await source.CountAsync();

            var items = await Sort(source, query, oldestFirst)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(ToDtoExpression)
                .ToListAsync();

            return new PagedResultDto<TicketDto>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalCount = totalCount
            };
        }

        public async Task<PagedResultDto<TicketDto>> GetAllTicketsAsync(int projectId, TicketQueryParams query, string? customerId)
        {
            var source = _context.Tickets.Where(t => t.ProjectId == projectId);

            if (customerId != null)
                source = source.Where(t => t.CustomerId == customerId);

            return await ToPagedResultAsync(source, query);
        }

        public async Task<TicketDto?> GetTicketByIdAsync(int projectId, int ticketId)
        {
            return await _context.Tickets
                .Where(t => t.Id == ticketId && t.ProjectId == projectId)
                .Select(ToDtoExpression)
                .FirstOrDefaultAsync();
        }

        public async Task<List<TicketChangeDto>?> GetTicketHistoryAsync(int projectId, int ticketId)
        {
            if (!await _context.Tickets.AnyAsync(t => t.Id == ticketId && t.ProjectId == projectId))
                return null;

            return await _context.TicketChanges
                .Where(c => c.TicketId == ticketId)
                .OrderBy(c => c.Id)
                .Select(c => new TicketChangeDto
                {
                    Id = c.Id,
                    Type = c.Type,
                    CreatedAt = c.CreatedAt,
                    UserId = c.UserId,
                    UserName = (c.User.FirstName + " " + c.User.LastName).Trim(),
                    From = c.From,
                    FromName = c.Type != TicketChangeType.Assignee ? null : _context.Users
                        .Where(u => u.Id == c.From).Select(u => (u.FirstName + " " + u.LastName).Trim()).FirstOrDefault(),
                    To = c.To,
                    ToName = c.Type != TicketChangeType.Assignee ? null : _context.Users
                        .Where(u => u.Id == c.To).Select(u => (u.FirstName + " " + u.LastName).Trim()).FirstOrDefault()
                })
                .ToListAsync();
        }

        public async Task<TicketDto?> UpdateTicketContentAsync(int projectId, int ticketId, string userId, UpdateTicketContentDto dto)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            _context.ExpectVersion(ticket, dto.Version!.Value);
            ticket.Title = dto.Title;
            ticket.Description = dto.Description;
            if (dto.AttachmentIds != null) await SetAttachmentsAsync(ticket, dto.AttachmentIds, userId);
            ticket.UpdatedAt = DateTime.UtcNow;

            return await SaveAsync(ticket, userId);
        }

        private async Task SetAttachmentsAsync(Ticket ticket, List<Guid> attachmentIds, string userId)
        {
            var removed = await _context.Attachments
                .Where(a => a.TicketId == ticket.Id && !attachmentIds.Contains(a.Id))
                .ToListAsync();
            var added = await _context.Attachments
                .Where(a => attachmentIds.Contains(a.Id))
                .Where(AttachmentService.IsUnsentBy(userId))
                .ToListAsync();

            _context.Attachments.RemoveRange(removed);
            added.ForEach(ticket.Attachments.Add);
        }

        public async Task<TicketDto?> UpdateTicketStatusAsync(int projectId, int ticketId, string userId, UpdateTicketStatusDto dto)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            ticket.Status = dto.Status!.Value;
            ticket.UpdatedAt = DateTime.UtcNow;

            return await SaveAsync(ticket, userId);
        }

        public async Task<TicketDto?> UpdateTicketPriorityAsync(int projectId, int ticketId, string userId, UpdateTicketPriorityDto dto)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            ticket.Priority = dto.Priority!.Value;
            ticket.UpdatedAt = DateTime.UtcNow;

            return await SaveAsync(ticket, userId);
        }

        public async Task<TicketDto?> AddLabelAsync(int projectId, int ticketId, int labelId, string userId)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            var label = await _context.Labels.FindAsync(labelId)
                ?? throw new KeyNotFoundException(LabelsController.MissingMessage);

            await _context.Entry(ticket).Collection(t => t.Labels).LoadAsync();
            if (!ticket.Labels.Contains(label))
            {
                ticket.Labels.Add(label);
                _context.TicketChanges.Add(
                    TicketChange.Create(ticketId, userId, TicketChangeType.LabelAdded, null, label.Name));
            }

            return await SaveAsync(ticket, userId);
        }

        public async Task<TicketDto?> RemoveLabelAsync(int projectId, int ticketId, int labelId, string userId)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            await _context.Entry(ticket).Collection(t => t.Labels).LoadAsync();
            var label = ticket.Labels.FirstOrDefault(l => l.Id == labelId);
            if (label != null)
            {
                ticket.Labels.Remove(label);
                _context.TicketChanges.Add(
                    TicketChange.Create(ticketId, userId, TicketChangeType.LabelRemoved, label.Name, null));
            }

            return await SaveAsync(ticket, userId);
        }

        public async Task<TicketDto?> AssignTicketAsync(int projectId, int ticketId, int expectedVersion, string userId, AssignTicketDto dto)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            _context.ExpectVersion(ticket, expectedVersion);
            ticket.AssignedToId = dto.AssignedToId;
            ticket.Status = TicketStatus.InProgress;
            ticket.UpdatedAt = DateTime.UtcNow;

            return await SaveAsync(ticket, userId);
        }

        public async Task<TicketDto?> TakeTicketAsync(int projectId, int ticketId, int expectedVersion, string userId)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            _context.ExpectVersion(ticket, expectedVersion);
            ticket.AssignedToId = userId;
            ticket.Status = TicketStatus.InProgress;
            ticket.UpdatedAt = DateTime.UtcNow;

            return await SaveAsync(ticket, userId);
        }

        public async Task<TicketDto?> UnassignTicketAsync(int projectId, int ticketId, int expectedVersion, string userId)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            _context.ExpectVersion(ticket, expectedVersion);
            ticket.AssignedToId = null;
            ticket.UpdatedAt = DateTime.UtcNow;

            return await SaveAsync(ticket, userId);
        }

        public async Task<TicketDto?> CloseTicketAsync(int projectId, int ticketId, string userId, CloseTicketDto dto)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            var now = DateTime.UtcNow;
            ticket.Status = TicketStatus.Closed;
            ticket.ClosedAt = now;
            ticket.ClosedById = userId;
            ticket.CloseReason = dto.Reason;
            ticket.UpdatedAt = now;

            return await SaveAsync(ticket, userId);
        }

        public async Task<TicketDto?> ReopenTicketAsync(int projectId, int ticketId, string userId)
        {
            var ticket = await LocateTicketAsync(projectId, ticketId);
            if (ticket == null) return null;

            ticket.Status = TicketStatus.Open;
            ticket.ClosedAt = null;
            ticket.ClosedById = null;
            ticket.CloseReason = null;
            ticket.UpdatedAt = DateTime.UtcNow;

            return await SaveAsync(ticket, userId);
        }

        public async Task<PagedResultDto<TicketDto>> GetQueueAsync(TicketQueryParams query)
        {
            return await ToPagedResultAsync(_context.Tickets, query, oldestFirst: true);
        }

        public async Task<PagedResultDto<TicketDto>> GetMyTicketsAsync(string userId, TicketQueryParams query)
        {
            return await ToPagedResultAsync(_context.Tickets.Where(t => t.CustomerId == userId), query);
        }

        public async Task<PagedResultDto<TicketDto>> GetAssignedTicketsAsync(string userId, TicketQueryParams query)
        {
            return await ToPagedResultAsync(_context.Tickets.Where(t => t.AssignedToId == userId), query);
        }
    }
}