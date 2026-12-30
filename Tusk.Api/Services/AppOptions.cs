using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Services
{
    public class AppOptions : IValidatableObject
    {
        public const string SectionName = "App";

        public string Url { get; set; } = "";

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (!Uri.TryCreate(Url, UriKind.Absolute, out var url) || (url.Scheme != Uri.UriSchemeHttp && url.Scheme != Uri.UriSchemeHttps))
                yield return new ValidationResult(
                    "App:Url must be the address people open Tusk at, such as https://tusk.example.com. It is used for links in emails.");
        }
    }
}
