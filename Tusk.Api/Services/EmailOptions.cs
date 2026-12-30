using System.ComponentModel.DataAnnotations;
using MailKit.Security;

namespace Tusk.Api.Services
{
    public class EmailOptions : IValidatableObject
    {
        public const string SectionName = "Email";

        [Required(ErrorMessage = "Email:Host is not set.")]
        public string Host { get; set; } = "";

        [Range(1, 65535, ErrorMessage = "Email:Port must be between 1 and 65535.")]
        public int Port { get; set; } = 587;

        public SecureSocketOptions Security { get; set; } = SecureSocketOptions.StartTls;

        public string? UserName { get; set; }
        public string? Password { get; set; }

        [Required(ErrorMessage = "Email:From is not set.")]
        [EmailAddress(ErrorMessage = "Email:From is not an email address.")]
        public string From { get; set; } = "";

        public TimeSpan RetryDelay { get; set; } = TimeSpan.FromSeconds(10);

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (!string.IsNullOrEmpty(UserName) && Security is not (SecureSocketOptions.StartTls or SecureSocketOptions.SslOnConnect))
                yield return new ValidationResult(
                    "Email:Security must be StartTls or SslOnConnect when Email:UserName is set, or the password could be sent unencrypted.");
        }
    }
}
