using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using Tusk.Api.Models;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class AccountEmailService : IAccountEmailService
    {
        private static readonly TimeSpan Cooldown = TimeSpan.FromMinutes(1);

        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IEmailQueue _emailQueue;
        private readonly IMemoryCache _cache;
        private readonly string _appUrl;

        public AccountEmailService(UserManager<ApplicationUser> userManager, IEmailQueue emailQueue, IMemoryCache cache, IOptions<AppOptions> options)
        {
            _userManager = userManager;
            _emailQueue = emailQueue;
            _cache = cache;
            _appUrl = options.Value.Url.TrimEnd('/');
        }

        public bool TryStartCooldown(string email)
        {
            var key = $"account-email:{_userManager.NormalizeEmail(email)}";
            if (_cache.TryGetValue(key, out _))
                return false;

            _cache.Set(key, true, Cooldown);
            return true;
        }

        public async Task SendConfirmationAsync(ApplicationUser user)
        {
            var token = await _userManager.GenerateEmailConfirmationTokenAsync(user);
            var link = CreateLink("confirm-email", user, token);

            _emailQueue.Enqueue(new EmailMessage(
                user.Email!,
                "Confirm your email for Tusk",
                $"""
                Hi,

                Open this link to confirm your email. After that you can log in to Tusk:

                {link}

                The link works for 24 hours. If you didn't create an account, you can ignore this email.
                """));
        }

        public async Task SendPasswordResetAsync(ApplicationUser user)
        {
            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            var link = CreateLink("reset-password", user, token);

            _emailQueue.Enqueue(new EmailMessage(
                user.Email!,
                "Set a new password for Tusk",
                $"""
                Hi,

                Someone asked for a new password for your Tusk account. Open this link to choose one:

                {link}

                The link works once, for 24 hours. If this wasn't you, you can ignore this email. Your password stays the same.
                """));
        }

        public async Task SendEmailChangeAsync(ApplicationUser user, string newEmail)
        {
            var token = await _userManager.GenerateChangeEmailTokenAsync(user, newEmail);
            var link = $"{CreateLink("confirm-new-email", user, token)}&email={Uri.EscapeDataString(newEmail)}";

            _emailQueue.Enqueue(new EmailMessage(
                newEmail,
                "Confirm your new email for Tusk",
                $"""
                Hi,

                Open this link to use this address for your Tusk account:

                {link}

                The link works for 24 hours. Until you open it, your old email stays in use. If you didn't ask for this, you can ignore this email.
                """));
        }

        public void SendEmailChangedNotice(string oldEmail, string newEmail)
        {
            _emailQueue.Enqueue(new EmailMessage(
                oldEmail,
                "Your Tusk email was changed",
                $"""
                Hi,

                The email of your Tusk account was changed to {newEmail}. This address no longer works for logging in.

                If this wasn't you, contact an administrator of Tusk right away.
                """));
        }

        private string CreateLink(string page, ApplicationUser user, string token) =>
            $"{_appUrl}/{page}#userId={Uri.EscapeDataString(user.Id)}&token={Uri.EscapeDataString(token)}";
    }
}
