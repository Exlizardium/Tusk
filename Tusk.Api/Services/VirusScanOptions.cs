using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Services
{
    public class VirusScanOptions : IValidatableObject
    {
        public const string SectionName = "VirusScan";

        public bool Enabled { get; set; } = true;

        public string Host { get; set; } = "";

        [Range(1, 65535, ErrorMessage = "VirusScan:Port must be between 1 and 65535.")]
        public int Port { get; set; } = 3310;

        public TimeSpan Timeout { get; set; } = TimeSpan.FromSeconds(60);

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (Enabled && string.IsNullOrWhiteSpace(Host))
                yield return new ValidationResult(
                    "VirusScan:Host is not set. Set it to the address of ClamAV, or set VirusScan:Enabled to false to accept files without checking them.");
        }
    }
}
