using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using Tusk.Api.Dtos.Auth;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly SignInManager<ApplicationUser> _signInManager;
        private readonly ISessionService _sessions;
        private readonly IAccountEmailService _accountEmails;
        public AuthController(UserManager<ApplicationUser> userManager, SignInManager<ApplicationUser> signInManager, ISessionService sessions, IAccountEmailService accountEmails)
        {
            _userManager = userManager;
            _signInManager = signInManager;
            _sessions = sessions;
            _accountEmails = accountEmails;
        }

        private string? GetUserId()
        {
            return User.FindFirstValue(ClaimTypes.NameIdentifier);
        }

        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterDto dto)
        {
            var existingUser = await _userManager.FindByEmailAsync(dto.Email);
            if (existingUser != null)
                return BadRequest("There's already an account with this email. Try logging in instead.");

            var user = new ApplicationUser
            {
                UserName = dto.Email,
                Email = dto.Email,
                FirstName = dto.FirstName,
                LastName = dto.LastName
            };

            var result = await _userManager.CreateAsync(user, dto.Password);

            if (!result.Succeeded)
                return BadRequest(result.Errors);

            await _userManager.AddToRoleAsync(user, "Customer");

            _accountEmails.TryStartCooldown(dto.Email);
            await _accountEmails.SendConfirmationAsync(user);

            return Ok("Registered successfully.");
        }

        [HttpPost("confirm-email")]
        public async Task<IActionResult> ConfirmEmail([FromBody] ConfirmEmailDto dto)
        {
            var user = await _userManager.FindByIdAsync(dto.UserId);

            if (user == null || !(await _userManager.ConfirmEmailAsync(user, dto.Token)).Succeeded)
                return BadRequest("This link doesn't work anymore. Log in to get a new one.");

            return NoContent();
        }

        [HttpPost("resend-confirmation")]
        public async Task<IActionResult> ResendConfirmation([FromBody] ResendConfirmationDto dto)
        {
            if (!_accountEmails.TryStartCooldown(dto.Email))
                return EmailJustSent();

            var user = await _userManager.FindByEmailAsync(dto.Email);

            if (user is { EmailConfirmed: false })
                await _accountEmails.SendConfirmationAsync(user);

            return NoContent();
        }

        [HttpPost("forgot-password")]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto dto)
        {
            if (!_accountEmails.TryStartCooldown(dto.Email))
                return EmailJustSent();

            var user = await _userManager.FindByEmailAsync(dto.Email);

            if (user != null)
                await _accountEmails.SendPasswordResetAsync(user);

            return NoContent();
        }

        [HttpPost("reset-password")]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto)
        {
            const string brokenLink = "This link doesn't work anymore. Ask for a new one.";

            var user = await _userManager.FindByIdAsync(dto.UserId);

            if (user == null)
                return BadRequest(brokenLink);

            user.EmailConfirmed = true;
            user.LockoutEnd = null;
            user.AccessFailedCount = 0;

            var result = await _userManager.ResetPasswordAsync(user, dto.Token, dto.Password);

            if (result.Succeeded)
                return NoContent();

            return result.Errors.Any(error => error.Code.StartsWith("Password"))
                ? BadRequest(result.Errors)
                : BadRequest(brokenLink);
        }

        [HttpPost("confirm-new-email")]
        public async Task<IActionResult> ConfirmNewEmail([FromBody] ConfirmNewEmailDto dto)
        {
            var user = await _userManager.FindByIdAsync(dto.UserId);
            var oldEmail = user?.Email;

            if (user != null)
                user.UserName = dto.Email;

            if (user == null || !(await _userManager.ChangeEmailAsync(user, dto.Email, dto.Token)).Succeeded)
                return BadRequest("This link was already used or has expired.");

            _accountEmails.SendEmailChangedNotice(oldEmail!, dto.Email);

            if (GetUserId() == user.Id)
                await _sessions.StartAsync(Response, user);

            return NoContent();
        }

        private ObjectResult EmailJustSent() =>
            StatusCode(StatusCodes.Status429TooManyRequests, "We've just sent you an email. Give it a minute, and check your spam folder too.");

        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto dto)
        {
            var user = await _userManager.FindByEmailAsync(dto.Email);

            if (user == null)
                return Unauthorized("That email or password isn't right.");

            var result = await _signInManager.CheckPasswordSignInAsync(user, dto.Password, lockoutOnFailure: true);

            if (result.IsLockedOut)
                return StatusCode(StatusCodes.Status423Locked, "Too many failed attempts. Wait a few minutes and try again.");

            if (!result.Succeeded)
                return Unauthorized("That email or password isn't right.");

            if (!user.EmailConfirmed)
                return StatusCode(StatusCodes.Status403Forbidden, "Confirm your email before you log in.");

            return Ok(await _sessions.StartAsync(Response, user));
        }

        [HttpPost("logout")]
        public IActionResult Logout()
        {
            _sessions.End(Response);

            return NoContent();
        }

        [Authorize]
        [HttpGet("me")]
        public async Task<IActionResult> GetCurrentUser()
        {
            var user = await _userManager.FindByIdAsync(GetUserId()!);

            if (user == null)
                return Unauthorized();

            var roles = await _userManager.GetRolesAsync(user);

            return Ok(new CurrentUserDto
            {
                Id = user.Id,
                FullName = $"{user.FirstName} {user.LastName}".Trim(),
                Email = user.Email!,
                Role = roles.Count > 0 ? roles.Select(Enum.Parse<RoleType>).Max() : null,
                ColorTheme = user.ColorTheme,
                ColorMode = user.ColorMode
            });
        }
    }
}
