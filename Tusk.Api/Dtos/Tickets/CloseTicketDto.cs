using System.ComponentModel.DataAnnotations;
using Tusk.Api.Models.Enums;

namespace Tusk.Api.Dtos.Tickets
{
    public class CloseTicketDto
    {
        [Required(ErrorMessage = "Choose a reason.")]
        [EnumDataType(typeof(TicketCloseReason), ErrorMessage = "Choose a reason.")]
        public TicketCloseReason? Reason { get; set; }
    }
}
