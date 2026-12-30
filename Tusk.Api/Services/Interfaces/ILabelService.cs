using Tusk.Api.Dtos.Labels;

namespace Tusk.Api.Services.Interfaces
{
    public interface ILabelService
    {
        Task<List<LabelListItemDto>> GetLabelsAsync();
        Task<bool> IsNameTakenAsync(string name, int? exceptId = null);
        Task<LabelDto> CreateLabelAsync(SaveLabelDto dto);
        Task<LabelDto?> UpdateLabelAsync(int id, SaveLabelDto dto);
        Task<bool> DeleteLabelAsync(int id);
    }
}
