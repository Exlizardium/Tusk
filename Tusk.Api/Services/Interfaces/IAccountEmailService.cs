using Tusk.Api.Models;

namespace Tusk.Api.Services.Interfaces
{
    public interface IAccountEmailService
    {
        bool TryStartCooldown(string email);
        Task SendConfirmationAsync(ApplicationUser user);
        Task SendPasswordResetAsync(ApplicationUser user);
        Task SendEmailChangeAsync(ApplicationUser user, string newEmail);
        void SendEmailChangedNotice(string oldEmail, string newEmail);
    }
}
