using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Net.Http.Headers;
using Tusk.Api.Dtos.Attachments;
using Tusk.Api.Services;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Controllers
{
    [Route("api/attachments")]
    [ApiController]
    [Authorize]
    public class AttachmentsController : ControllerBase
    {
        public const string UnavailableMessage = "One of the files is no longer available. Remove it and add it again.";

        private const int MaxRequestSize = UploadLimits.MaxFileSize + 1024 * 1024;
        private const int MaxFileNameLength = 255;

        private static readonly Dictionary<string, string> ContentTypes = new(StringComparer.OrdinalIgnoreCase)
        {
            [".png"] = "image/png",
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".gif"] = "image/gif",
            [".webp"] = "image/webp",
            [".pdf"] = "application/pdf",
            [".txt"] = "text/plain",
            [".log"] = "text/plain",
            [".csv"] = "text/csv",
            [".json"] = "application/json",
            [".xml"] = "application/xml",
            [".md"] = "text/markdown",
            [".doc"] = "application/msword",
            [".xls"] = "application/vnd.ms-excel",
            [".ppt"] = "application/vnd.ms-powerpoint",
            [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            [".zip"] = "application/zip"
        };

        private readonly IAttachmentService _attachmentService;
        private readonly IVirusScanner _virusScanner;

        public AttachmentsController(IAttachmentService attachmentService, IVirusScanner virusScanner)
        {
            _attachmentService = attachmentService;
            _virusScanner = virusScanner;
        }

        private string GetUserId()
        {
            return User.FindFirstValue(ClaimTypes.NameIdentifier) ?? throw new Exception("User ID not found");
        }

        private bool IsAgentOrAdmin()
        {
            return User.IsInRole("Agent") || User.IsInRole("Admin");
        }

        [HttpPost]
        [RequestSizeLimit(MaxRequestSize)]
        public async Task<IActionResult> Upload(IFormFile file, CancellationToken cancellationToken)
        {
            var fileName = CleanFileName(file.FileName);

            if (!ContentTypes.TryGetValue(Path.GetExtension(fileName), out var contentType))
                return BadRequest("This type of file can't be added. Use images, PDF, text, Office or zip files.");

            if (file.Length == 0)
                return BadRequest("That file is empty.");

            if (file.Length > UploadLimits.MaxFileSize)
                return BadRequest("That file is too big. Use files up to 10 MB.");

            switch (await ScanAsync(file, cancellationToken))
            {
                case VirusScanResult.Infected:
                    return BadRequest("This file might contain a virus, so it wasn't added.");
                case VirusScanResult.Unavailable:
                    return StatusCode(StatusCodes.Status503ServiceUnavailable,
                        "We can't check files for viruses right now. Try again in a few minutes.");
            }

            var attachment = await _attachmentService.SaveAsync(fileName, contentType, file, GetUserId(), cancellationToken);
            if (attachment == null)
                return StatusCode(StatusCodes.Status429TooManyRequests,
                    "This file would go over your daily upload limit. Try again later, or ask an admin for more space.");

            return CreatedAtAction(nameof(Download), new { id = attachment.Id }, attachment);
        }

        private async Task<VirusScanResult> ScanAsync(IFormFile file, CancellationToken cancellationToken)
        {
            await using var content = file.OpenReadStream();
            return await _virusScanner.ScanAsync(content, cancellationToken);
        }

        [HttpGet("{id:guid}")]
        public async Task<IActionResult> Download(Guid id)
        {
            var attachment = await _attachmentService.GetAccessAsync(id);
            if (attachment == null)
                return NotFound();

            var userId = GetUserId();
            if (attachment.TicketCustomerId == null && attachment.UploadedById != userId)
                return NotFound();

            if (attachment.TicketCustomerId != null && attachment.TicketCustomerId != userId && !IsAgentOrAdmin())
                return Forbid();

            var content = _attachmentService.OpenRead(id);
            if (content == null)
                return NotFound();

            var isImage = attachment.ContentType.StartsWith("image/");
            var disposition = new ContentDispositionHeaderValue(isImage ? "inline" : "attachment");
            disposition.SetHttpFileName(attachment.FileName);

            Response.Headers.ContentDisposition = disposition.ToString();
            Response.Headers.XContentTypeOptions = "nosniff";
            Response.Headers.ContentSecurityPolicy = "default-src 'none'; sandbox";
            Response.Headers.CacheControl = "private, max-age=3600";
            return File(content, attachment.ContentType);
        }

        [HttpDelete("{id:guid}")]
        public async Task<IActionResult> DeleteUnsent(Guid id)
        {
            return await _attachmentService.DeleteUnsentAsync(id, GetUserId()) ? NoContent() : NotFound();
        }

        private static string CleanFileName(string fileName)
        {
            var name = new string([.. fileName[(fileName.LastIndexOfAny(['/', '\\']) + 1)..].Where(c => !char.IsControl(c))]).Trim();
            if (name.Length <= MaxFileNameLength) return name;

            var extension = Path.GetExtension(name);
            return extension.Length < MaxFileNameLength ? name[..(MaxFileNameLength - extension.Length)] + extension : name[..MaxFileNameLength];
        }
    }
}
