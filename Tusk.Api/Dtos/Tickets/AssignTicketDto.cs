using System.ComponentModel.DataAnnotations;

namespace Tusk.Api.Dtos.Tickets
{
    public class AssignTicketDto
    {
        [Required(ErrorMessage = "Choose a person.")]
        public string AssignedToId { get; set; } = null!;
    }
}
