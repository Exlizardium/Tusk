using Tusk.Api.Models.Enums;

namespace Tusk.Api.Dtos.Labels
{
    public class LabelDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = null!;
        public LabelColor Color { get; set; }
    }
}
