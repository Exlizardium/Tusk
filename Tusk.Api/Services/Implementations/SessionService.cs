using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using Tusk.Api.Dtos.Auth;
using Tusk.Api.Middleware;
using Tusk.Api.Models;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class SessionService : ISessionService
    {
        public const string CookieName = "tusk_auth";

        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IConfiguration _configuration;

        public SessionService(UserManager<ApplicationUser> userManager, IConfiguration configuration)
        {
            _userManager = userManager;
            _configuration = configuration;
        }

        public async Task<AuthResponseDto> StartAsync(HttpResponse response, ApplicationUser user)
        {
            var token = await GenerateJwtTokenAsync(user);

            var cookieOptions = CreateCookieOptions();
            cookieOptions.Expires = token.Expiration;
            response.Cookies.Append(CookieName, token.Token, cookieOptions);

            return token;
        }

        public void End(HttpResponse response) => response.Cookies.Delete(CookieName, CreateCookieOptions());

        private CookieOptions CreateCookieOptions()
        {
            return new CookieOptions
            {
                HttpOnly = true,
                Secure = _configuration.GetValue("Jwt:SecureCookie", true),
                SameSite = SameSiteMode.Strict,
                Path = "/"
            };
        }

        private async Task<AuthResponseDto> GenerateJwtTokenAsync(ApplicationUser user)
        {
            var roles = await _userManager.GetRolesAsync(user);

            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.NameIdentifier, user.Id),
                new Claim(ClaimTypes.Email, user.Email!),
                new Claim(SessionValidator.SecurityStampClaim, user.SecurityStamp!)
            };

            foreach (var role in roles)
            {
                claims.Add(new Claim(ClaimTypes.Role, role));
            }

            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_configuration["Jwt:Key"]!));
            var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

            var expires = DateTime.UtcNow.AddMinutes(
                Convert.ToDouble(_configuration["Jwt:ExpiresMinutes"])
            );

            var token = new JwtSecurityToken(
                issuer: _configuration["Jwt:Issuer"],
                audience: _configuration["Jwt:Audience"],
                claims: claims,
                expires: expires,
                signingCredentials: creds
            );

            return new AuthResponseDto
            {
                Token = new JwtSecurityTokenHandler().WriteToken(token),
                Expiration = expires
            };
        }
    }
}
