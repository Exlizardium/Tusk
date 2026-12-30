using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Tusk.Api.Dtos.Profile;
using Tusk.Api.Models;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class ProfileController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly SignInManager<ApplicationUser> _signInManager;
        private readonly ISessionService _sessions;
        private readonly IAccountEmailService _accountEmails;

        public ProfileController(UserManager<ApplicationUser> userManager, SignInManager<ApplicationUser> signInManager, ISessionService sessions, IAccountEmailService accountEmails)
        {
            _userManager = userManager;
            _signInManager = signInManager;
            _sessions = sessions;
            _accountEmails = accountEmails;
        }

        private Task<ApplicationUser?> FindCallerAsync() =>
            _userManager.FindByIdAsync(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

        [HttpGet]
        public async Task<IActionResult> GetProfile()
        {
            var user = await FindCallerAsync();

            return user == null ? Unauthorized() : Ok(ToDto(user));
        }

        [HttpPut("name")]
        public async Task<IActionResult> UpdateName([FromBody] UpdateNameDto dto)
        {
            var user = await FindCallerAsync();

            if (user == null)
                return Unauthorized();

            user.FirstName = dto.FirstName.Trim();
            user.LastName = dto.LastName.Trim();

            var result = await _userManager.UpdateAsync(user);

            return result.Succeeded ? Ok(ToDto(user)) : BadRequest(result.Errors);
        }

        [HttpPut("appearance")]
        public async Task<IActionResult> UpdateAppearance([FromBody] UpdateAppearanceDto dto)
        {
            var user = await FindCallerAsync();

            if (user == null)
                return Unauthorized();

            user.ColorTheme = dto.ColorTheme!.Value;
            user.ColorMode = dto.ColorMode!.Value;

            var result = await _userManager.UpdateAsync(user);

            return result.Succeeded ? NoContent() : BadRequest(result.Errors);
        }

        [HttpPut("password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            var user = await FindCallerAsync();

            if (user == null)
                return Unauthorized();

            if (await CheckPasswordAsync(user, dto.CurrentPassword) is { } refused)
                return refused;

            var result = await _userManager.ChangePasswordAsync(user, dto.CurrentPassword, dto.NewPassword);

            if (!result.Succeeded)
                return BadRequest(result.Errors);

            return Ok(await _sessions.StartAsync(Response, user));
        }

        [HttpPost("email")]
        public async Task<IActionResult> ChangeEmail([FromBody] ChangeEmailDto dto)
        {
            var user = await FindCallerAsync();

            if (user == null)
                return Unauthorized();

            if (await CheckPasswordAsync(user, dto.CurrentPassword) is { } refused)
                return refused;

            if (_userManager.NormalizeEmail(dto.Email) == user.NormalizedEmail)
                return FieldError(nameof(dto.Email), "This is already your email.");

            if (await _userManager.FindByEmailAsync(dto.Email) != null)
                return FieldError(nameof(dto.Email), "There's already an account with this email.");

            if (!_accountEmails.TryStartCooldown(dto.Email))
                return StatusCode(StatusCodes.Status429TooManyRequests, "We've just sent an email there. Give it a minute, and check your spam folder too.");

            await _accountEmails.SendEmailChangeAsync(user, dto.Email);

            return NoContent();
        }

        private async Task<IActionResult?> CheckPasswordAsync(ApplicationUser user, string password)
        {
            var result = await _signInManager.CheckPasswordSignInAsync(user, password, lockoutOnFailure: true);

            if (result.IsLockedOut)
                return StatusCode(StatusCodes.Status423Locked, "Too many failed attempts. Wait a few minutes and try again.");

            return result.Succeeded ? null : FieldError("CurrentPassword", "That password isn't right.");
        }

        private ActionResult FieldError(string field, string message)
        {
            ModelState.AddModelError(field, message);
            return ValidationProblem(ModelState);
        }

        private static ProfileDto ToDto(ApplicationUser user) =>
            new() { FirstName = user.FirstName, LastName = user.LastName, Email = user.Email! };
    }
}
