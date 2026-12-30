using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using Tusk.Api.Dtos.Tickets;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Services.Implementations;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Controllers
{
    [Route("api/projects/{projectId}/tickets")]
    [ApiController]
    public class TicketsController : ControllerBase
    {
        private readonly ITicketService _ticketService;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IAttachmentService _attachmentService;

        public TicketsController(
            ITicketService ticketService, UserManager<ApplicationUser> userManager, IAttachmentService attachmentService)
        {
            _ticketService = ticketService;
            _userManager = userManager;
            _attachmentService = attachmentService;
        }

        private string? GetUserId()
        {
            return User.FindFirstValue(ClaimTypes.NameIdentifier);
        }

        private bool IsAgentOrAdmin()
        {
            return User.IsInRole("Agent") || User.IsInRole("Admin");
        }

        private static bool IsHeldBySomeoneElse(TicketDto ticket, string userId) =>
            ticket.AssignedToId != null && ticket.AssignedToId != userId;

        [Authorize]
        [HttpGet]
        public async Task<IActionResult> GetAll(int projectId, [FromQuery] TicketQueryParams query)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var customerFilter = IsAgentOrAdmin() ? null : userId;
            var tickets = await _ticketService.GetAllTicketsAsync(projectId, query, customerFilter);

            return Ok(tickets);
        }

        [Authorize]
        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int projectId, int id)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var ticket = await _ticketService.GetTicketByIdAsync(projectId, id);

            if (ticket == null)
                return NotFound();

            if (ticket.CustomerId != userId && !IsAgentOrAdmin())
                return Forbid();

            return Ok(ticket);
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpGet("{id}/history")]
        public async Task<IActionResult> GetHistory(int projectId, int id)
        {
            var history = await _ticketService.GetTicketHistoryAsync(projectId, id);
            return history == null ? NotFound() : Ok(history);
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpPut("{id}/labels/{labelId}")]
        public async Task<IActionResult> AddLabel(int projectId, int id, int labelId)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var ticket = await _ticketService.AddLabelAsync(projectId, id, labelId, userId);
            return ticket == null ? NotFound() : Ok(ticket);
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpDelete("{id}/labels/{labelId}")]
        public async Task<IActionResult> RemoveLabel(int projectId, int id, int labelId)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var ticket = await _ticketService.RemoveLabelAsync(projectId, id, labelId, userId);
            return ticket == null ? NotFound() : Ok(ticket);
        }

        [Authorize]
        [HttpPost]
        public async Task<IActionResult> Create(int projectId, [FromBody] CreateTicketDto dto)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            if (!await _attachmentService.AreAvailableAsync(dto.AttachmentIds, userId))
                return BadRequest(AttachmentsController.UnavailableMessage);

            var createdTicket = await _ticketService.CreateTicketAsync(projectId, dto, userId);

            return CreatedAtAction(nameof(GetById), new { projectId, id = createdTicket.Id }, createdTicket);
        }

        [Authorize]
        [HttpPut("{id}/content")]
        public async Task<IActionResult> UpdateContent(int projectId, int id, [FromBody] UpdateTicketContentDto dto)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var existing = await _ticketService.GetTicketByIdAsync(projectId, id);
            if (existing == null) return NotFound();

            if (existing.CustomerId != userId && !IsAgentOrAdmin())
                return Forbid();

            if (existing.Version != dto.Version)
                return Conflict(existing);

            if (!await _attachmentService.AreAvailableAsync(dto.AttachmentIds ?? [], userId, id))
                return BadRequest(AttachmentsController.UnavailableMessage);

            var updatedTicket = await _ticketService.UpdateTicketContentAsync(projectId, id, userId, dto);
            if (updatedTicket == null)
                return NotFound();

            _attachmentService.DeleteFiles(existing.Attachments.ExceptBy(updatedTicket.Attachments.Select(a => a.Id), a => a.Id));
            return Ok(updatedTicket);
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpPut("{id}/status")]
        public async Task<IActionResult> UpdateStatus(int projectId, int id, [FromBody] UpdateTicketStatusDto dto)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            if (dto.Status == TicketStatus.Closed)
                return BadRequest("Use the close endpoint to close a ticket");

            var existing = await _ticketService.GetTicketByIdAsync(projectId, id);
            if (existing == null) return NotFound();

            if (existing.Status == TicketStatus.Closed)
                return Conflict("Reopen the ticket before changing its status.");

            var updatedTicket = await _ticketService.UpdateTicketStatusAsync(projectId, id, userId, dto);
            if (updatedTicket == null)
                return NotFound();
            return Ok(updatedTicket);
        }

        [Authorize]
        [HttpPut("{id}/close")]
        public async Task<IActionResult> Close(int projectId, int id, [FromBody] CloseTicketDto dto)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var existing = await _ticketService.GetTicketByIdAsync(projectId, id);
            if (existing == null) return NotFound();

            if (existing.CustomerId != userId && !IsAgentOrAdmin())
                return Forbid();

            if (existing.Status == TicketStatus.Closed)
                return Conflict("This ticket is already closed.");

            var closedTicket = await _ticketService.CloseTicketAsync(projectId, id, userId, dto);
            if (closedTicket == null)
                return NotFound();
            return Ok(closedTicket);
        }

        [Authorize]
        [HttpPut("{id}/reopen")]
        public async Task<IActionResult> Reopen(int projectId, int id)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var existing = await _ticketService.GetTicketByIdAsync(projectId, id);
            if (existing == null) return NotFound();

            if (existing.CustomerId != userId && !IsAgentOrAdmin())
                return Forbid();

            if (existing.Status != TicketStatus.Closed)
                return Conflict("This ticket isn't closed.");

            var reopenedTicket = await _ticketService.ReopenTicketAsync(projectId, id, userId);
            if (reopenedTicket == null)
                return NotFound();
            return Ok(reopenedTicket);
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpPut("{id}/priority")]
        public async Task<IActionResult> UpdatePriority(int projectId, int id, [FromBody] UpdateTicketPriorityDto dto)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var updatedTicket = await _ticketService.UpdateTicketPriorityAsync(projectId, id, userId, dto);
            if (updatedTicket == null)
                return NotFound();
            return Ok(updatedTicket);
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpPut("{id}/assign")]
        public async Task<IActionResult> AssignTicket(int projectId, int id, [FromBody] AssignTicketDto dto)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var assignee = await _userManager.FindByIdAsync(dto.AssignedToId);
            if (assignee == null)
                return BadRequest("This person no longer has an account.");

            if (!await _userManager.IsInRoleAsync(assignee, "Agent") && !await _userManager.IsInRoleAsync(assignee, "Admin"))
                return BadRequest("Tickets can only be assigned to agents and admins.");

            var existing = await _ticketService.GetTicketByIdAsync(projectId, id);
            if (existing == null) return NotFound();

            if (IsHeldBySomeoneElse(existing, userId) && !User.IsInRole("Admin"))
                return Conflict($"{existing.AssignedToName} has this ticket. Only they or an admin can hand it over.");

            if (existing.Status == TicketStatus.Closed)
                return Conflict("This ticket is closed. Reopen it first.");

            var updatedTicket = await _ticketService.AssignTicketAsync(projectId, id, existing.Version, userId, dto);
            if (updatedTicket == null)
                return NotFound();

            return Ok(updatedTicket);
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpPut("{id}/take")]
        public async Task<IActionResult> TakeTicket(int projectId, int id, [FromQuery] bool takeOver = false)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            if (takeOver && !User.IsInRole("Admin"))
                return Forbid();

            var existing = await _ticketService.GetTicketByIdAsync(projectId, id);
            if (existing == null) return NotFound();

            if (existing.Status == TicketStatus.Closed)
                return Conflict("This ticket is closed. Reopen it first.");

            if (IsHeldBySomeoneElse(existing, userId) && !takeOver)
                return Conflict($"{existing.AssignedToName} already has this ticket.");

            var updatedTicket = await _ticketService.TakeTicketAsync(projectId, id, existing.Version, userId);
            if (updatedTicket == null)
                return NotFound();

            return Ok(updatedTicket);
        }

        [Authorize(Roles = "Agent,Admin")]
        [HttpPut("{id}/unassign")]
        public async Task<IActionResult> UnassignTicket(int projectId, int id)
        {
            var userId = GetUserId();
            if (userId == null)
                return Unauthorized();

            var existing = await _ticketService.GetTicketByIdAsync(projectId, id);
            if (existing == null) return NotFound();

            if (IsHeldBySomeoneElse(existing, userId) && !User.IsInRole("Admin"))
                return Conflict($"{existing.AssignedToName} has this ticket. Only they or an admin can hand it over.");

            var updatedTicket = await _ticketService.UnassignTicketAsync(projectId, id, existing.Version, userId);
            if (updatedTicket == null)
                return NotFound();

            return Ok(updatedTicket);
        }
    }
}