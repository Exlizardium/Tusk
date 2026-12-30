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
            var link = $"{_appUrl}/confirm-email#userId={Uri.EscapeDataString(user.Id)}&token={Uri.EscapeDataString(token)}";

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
    }
}
