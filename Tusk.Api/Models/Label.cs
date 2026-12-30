using Tusk.Api.Models.Enums;

namespace Tusk.Api.Models
{
    public class Label
    {
        public const int MaxNameLength = 30;

        public int Id { get; set; }

        public string Name { get; set; } = null!;
        public string NormalizedName { get; set; } = null!;
        public LabelColor Color { get; set; }

        public ICollection<Ticket> Tickets { get; set; } = new List<Ticket>();
    }
}
