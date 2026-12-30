using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Tusk.Api.Dtos.Common;
using Tusk.Api.Dtos.Tickets;

namespace Tusk.Api.Middleware
{
    public class HideLabelsFromCustomersFilter : IActionFilter
    {
        public void OnActionExecuting(ActionExecutingContext context)
        {
            if (IsStaff(context.HttpContext.User)) return;

            foreach (var query in context.ActionArguments.Values.OfType<TicketQueryParams>())
                query.LabelId = null;
        }

        public void OnActionExecuted(ActionExecutedContext context)
        {
            if (IsStaff(context.HttpContext.User)) return;

            var tickets = (context.Result as ObjectResult)?.Value switch
            {
                TicketDto ticket => [ticket],
                PagedResultDto<TicketDto> page => page.Items,
                _ => Enumerable.Empty<TicketDto>()
            };

            foreach (var ticket in tickets)
                ticket.Labels = [];
        }

        private static bool IsStaff(ClaimsPrincipal user) => user.IsInRole("Agent") || user.IsInRole("Admin");
    }
}
