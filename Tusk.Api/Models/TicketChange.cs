using Tusk.Api.Models.Enums;

namespace Tusk.Api.Models
{
    public class TicketChange
    {
        public int Id { get; set; }

        public int TicketId { get; set; }
        public Ticket Ticket { get; set; } = null!;

        public string UserId { get; set; } = null!;
        public ApplicationUser User { get; set; } = null!;

        public TicketChangeType Type { get; set; }
        public string? From { get; set; }
        public string? To { get; set; }

        public DateTime CreatedAt { get; set; }

        public static TicketChange Create<T>(int ticketId, string userId, TicketChangeType type, T from, T to) =>
            new()
            {
                TicketId = ticketId,
                UserId = userId,
                Type = type,
                From = ToValue(from),
                To = ToValue(to),
                CreatedAt = DateTime.UtcNow
            };

        private static string? ToValue<T>(T value) => value is Enum number ? number.ToString("D") : value?.ToString();
    }
}
