using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace Tusk.Api.Hubs
{
    [Authorize]
    public class LiveHub : Hub<ILiveClient>
    {
        public const string Path = "/api/live";
        public const string StaffGroup = "staff";

        public override async Task OnConnectedAsync()
        {
            if (Context.User!.IsInRole("Agent") || Context.User.IsInRole("Admin"))
                await Groups.AddToGroupAsync(Context.ConnectionId, StaffGroup);

            await base.OnConnectedAsync();
        }
    }
}
