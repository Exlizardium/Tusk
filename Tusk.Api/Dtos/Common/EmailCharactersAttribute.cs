using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Common
{
    public class EmailCharactersAttribute : ValidationAttribute
    {
        public const string Allowed = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@.!#$%&'*+-/=?^_`{|}~";

        public EmailCharactersAttribute()
            : base("Use an email without spaces, accents or unusual characters.")
        {
        }

        public override bool IsValid(object? value) => value is not string email || email.All(c => Allowed.Contains(c));
    }
}
