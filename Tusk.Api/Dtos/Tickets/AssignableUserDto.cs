namespace Tusk.Api.Dtos.Tickets
{
    public class AssignableUserDto
    {
        public string Id { get; set; } = null!;
        public string FullName { get; set; } = null!;
        public string? Email { get; set; }
    }
}
