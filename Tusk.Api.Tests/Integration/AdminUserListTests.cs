using System.Net.Http.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Tusk.Api.Dtos.Admin;
using Tusk.Api.Dtos.Common;
using Tusk.Api.Models;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class AdminUserListTests : IDisposable
    {
        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        private async Task AddPersonAsync(string firstName, string lastName, string email, params string[] roles)
        {
            using var scope = _factory.Services.CreateScope();
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var person = new ApplicationUser { UserName = email, Email = email, FirstName = firstName, LastName = lastName };
            Assert.True((await users.CreateAsync(person, ApiFactoryBase.Password)).Succeeded);
            Assert.True((await users.AddToRolesAsync(person, roles)).Succeeded);
        }

        private async Task<PagedResultDto<UserWithRoleDto>> SearchAsync(string query)
        {
            await AddPersonAsync("Ann", "Lee", "ann@shop.test", "Customer");
            await AddPersonAsync("Leeroy", "Fox", "fox@shop.test", "Agent");
            await AddPersonAsync("Bea", "Hill", "bea_h@desk.test", "Agent", "Customer");
            var admin = await _factory.LoginAsNewUserAsync("Admin");

            var page = await admin.Client.GetFromJsonAsync<PagedResultDto<UserWithRoleDto>>($"/api/admin/users-with-roles?{query}");
            return page!;
        }

        [Theory]
        [InlineData("search=lee", "Ann Lee", "Leeroy Fox")]
        [InlineData("search=ANN%20L", "Ann Lee")]
        [InlineData("search=%20ann%20", "Ann Lee")]
        [InlineData("search=Desk.test", "Bea Hill")]
        [InlineData("search=_", "Bea Hill")]
        [InlineData("search=%25")]
        [InlineData("role=0", "Ann Lee")]
        [InlineData("role=1", "Bea Hill", "Leeroy Fox")]
        [InlineData("role=1&search=lee", "Leeroy Fox")]
        [InlineData("role=2", "Admin Test")]
        public async Task GetUsers_FindsByNameOrEmailAndRole(string query, params string[] expected)
        {
            var page = await SearchAsync(query);

            Assert.Equal(expected, page.Items.Select(user => user.FullName).Order());
            Assert.Equal(expected.Length, page.TotalCount);
        }

        [Fact]
        public async Task GetUsers_CountsAllMatches_WhenTheyDontFitOnOnePage()
        {
            var page = await SearchAsync("role=1&pageSize=1&page=2");

            Assert.Equal("Leeroy Fox", Assert.Single(page.Items).FullName);
            Assert.Equal(2, page.TotalCount);
        }
    }
}
