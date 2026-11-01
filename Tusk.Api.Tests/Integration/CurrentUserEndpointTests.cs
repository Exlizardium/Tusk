using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Tusk.Api.Dtos.Admin;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class CurrentUserEndpointTests : IDisposable
    {
        private const string Url = "/api/auth/me";

        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        private async Task ChangeUserAsync(string userId, Func<UserManager<ApplicationUser>, ApplicationUser, Task> change)
        {
            using var scope = _factory.Services.CreateScope();
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var user = await userManager.FindByIdAsync(userId);
            await change(userManager, user!);
        }

        [Fact]
        public async Task Me_Returns401_WithoutToken()
        {
            var response = await _factory.CreateClient().GetAsync(Url);

            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }

        [Theory]
        [InlineData("Customer", RoleType.Customer)]
        [InlineData("Agent", RoleType.Agent)]
        [InlineData("Admin", RoleType.Admin)]
        public async Task Me_ReturnsTheCallersOwnDetailsAndRole(string role, RoleType expectedRole)
        {
            await _factory.LoginAsNewUserAsync("Customer");
            var caller = await _factory.LoginAsNewUserAsync(role);

            var me = await caller.Client.GetFromJsonAsync<UserWithRoleDto>(Url);

            Assert.Equal(caller.Id, me!.Id);
            Assert.Equal(caller.Email, me.Email);
            Assert.Equal($"{role} Test", me.FullName);
            Assert.Equal(expectedRole, me.Role);
        }

        [Fact]
        public async Task Me_TrimsFullName_WhenLastNameIsEmpty()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            await ChangeUserAsync(caller.Id, (userManager, user) =>
            {
                user.LastName = "";
                return userManager.UpdateAsync(user);
            });

            var me = await caller.Client.GetFromJsonAsync<UserWithRoleDto>(Url);

            Assert.Equal("Customer", me!.FullName);
        }

        [Fact]
        public async Task Me_ReturnsCurrentRoleFromDatabase_NotTheRoleInTheToken()
        {
            var caller = await _factory.LoginAsNewUserAsync("Agent");
            await ChangeUserAsync(caller.Id, async (userManager, user) =>
            {
                await userManager.RemoveFromRoleAsync(user, "Agent");
                await userManager.AddToRoleAsync(user, "Customer");
            });

            var me = await caller.Client.GetFromJsonAsync<UserWithRoleDto>(Url);

            Assert.Equal(RoleType.Customer, me!.Role);
        }

        [Fact]
        public async Task Me_ReturnsHighestRole_ForLegacyMultiRoleUser()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            await ChangeUserAsync(caller.Id, (userManager, user) => userManager.AddToRoleAsync(user, "Admin"));

            var me = await caller.Client.GetFromJsonAsync<UserWithRoleDto>(Url);

            Assert.Equal(RoleType.Admin, me!.Role);
        }

        [Fact]
        public async Task Me_ReturnsNullRole_WhenUserHasNoRole()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            await ChangeUserAsync(caller.Id, (userManager, user) => userManager.RemoveFromRoleAsync(user, "Customer"));

            var me = await caller.Client.GetFromJsonAsync<UserWithRoleDto>(Url);

            Assert.Null(me!.Role);
        }

        [Fact]
        public async Task Me_Returns401_WhenUserNoLongerExists()
        {
            var caller = await _factory.LoginAsNewUserAsync("Customer");
            await ChangeUserAsync(caller.Id, (userManager, user) => userManager.DeleteAsync(user));
            Assert.False(await _factory.QueryAsync(db => db.Users.AnyAsync(u => u.Id == caller.Id)));

            var response = await caller.Client.GetAsync(Url);

            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }
    }
}
