using Microsoft.EntityFrameworkCore;
using Tusk.Api.Data;
using Tusk.Api.Dtos.Labels;
using Tusk.Api.Models;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class LabelService : ILabelService
    {
        private readonly AppDbContext _context;
        private readonly ILiveUpdates _live;

        public LabelService(AppDbContext context, ILiveUpdates live)
        {
            _context = context;
            _live = live;
        }

        public async Task<List<LabelListItemDto>> GetLabelsAsync()
        {
            return await _context.Labels
                .OrderBy(l => l.NormalizedName)
                .Select(l => new LabelListItemDto { Id = l.Id, Name = l.Name, Color = l.Color, TicketCount = l.Tickets.Count })
                .ToListAsync();
        }

        public async Task<bool> IsNameTakenAsync(string name, int? exceptId = null)
        {
            var normalizedName = Normalize(name);
            return await _context.Labels.AnyAsync(l => l.NormalizedName == normalizedName && l.Id != exceptId);
        }

        public async Task<LabelDto> CreateLabelAsync(SaveLabelDto dto)
        {
            var label = new Label();
            _context.Labels.Add(label);
            return await SaveAsync(label, dto);
        }

        public async Task<LabelDto?> UpdateLabelAsync(int id, SaveLabelDto dto)
        {
            var label = await _context.Labels.FindAsync(id);
            return label == null ? null : await SaveAsync(label, dto);
        }

        public async Task<bool> DeleteLabelAsync(int id)
        {
            var deleted = await _context.Labels.Where(l => l.Id == id).ExecuteDeleteAsync();
            if (deleted == 0) return false;

            await _live.LabelsChangedAsync();
            return true;
        }

        private async Task<LabelDto> SaveAsync(Label label, SaveLabelDto dto)
        {
            label.Name = dto.Name.Trim();
            label.NormalizedName = Normalize(dto.Name);
            label.Color = dto.Color!.Value;

            await _context.SaveChangesAsync();
            await _live.LabelsChangedAsync();

            return new LabelDto { Id = label.Id, Name = label.Name, Color = label.Color };
        }

        private static string Normalize(string name) => name.Trim().ToUpperInvariant();
    }
}
