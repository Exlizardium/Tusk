using Tusk.Api.Dtos.Auth;
using Tusk.Api.Models;

namespace Tusk.Api.Services.Interfaces
{
    public interface ISessionService
    {
        Task<AuthResponseDto> StartAsync(HttpResponse response, ApplicationUser user);
        void End(HttpResponse response);
    }
}
