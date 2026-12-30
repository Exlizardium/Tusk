using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Tusk.Api.Dtos.Labels;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Controllers
{
    [Route("api/labels")]
    [ApiController]
    public class LabelsController : ControllerBase
    {
        public const string NameTakenMessage = "There's already a label with this name.";
        public const string MissingMessage = "This label no longer exists.";

        private readonly ILabelService _labelService;

        public LabelsController(ILabelService labelService)
        {
            _labelService = labelService;
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpGet]
        public async Task<IActionResult> GetLabels()
        {
            return Ok(await _labelService.GetLabelsAsync());
        }

        [Authorize(Roles = "Admin")]
        [HttpPost]
        public async Task<IActionResult> CreateLabel([FromBody] SaveLabelDto dto)
        {
            if (await _labelService.IsNameTakenAsync(dto.Name))
                return Conflict(NameTakenMessage);

            var label = await _labelService.CreateLabelAsync(dto);
            return CreatedAtAction(nameof(GetLabels), label);
        }

        [Authorize(Roles = "Admin")]
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateLabel(int id, [FromBody] SaveLabelDto dto)
        {
            if (await _labelService.IsNameTakenAsync(dto.Name, exceptId: id))
                return Conflict(NameTakenMessage);

            var label = await _labelService.UpdateLabelAsync(id, dto);
            return label == null ? NotFound(MissingMessage) : Ok(label);
        }

        [Authorize(Roles = "Admin")]
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteLabel(int id)
        {
            return await _labelService.DeleteLabelAsync(id) ? NoContent() : NotFound(MissingMessage);
        }
    }
}
