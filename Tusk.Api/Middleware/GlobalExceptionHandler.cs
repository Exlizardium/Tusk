using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Tusk.Api.Controllers;

namespace Tusk.Api.Middleware
{
    public class GlobalExceptionHandler : IExceptionHandler
    {
        private readonly ILogger<GlobalExceptionHandler> _logger;

        public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
        {
            _logger = logger;
        }

        public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
        {
            _logger.LogError(exception, "Unhandled exception");

            var (statusCode, title) = exception switch
            {
                KeyNotFoundException => (StatusCodes.Status404NotFound, exception.Message),
                DbUpdateConcurrencyException =>
                    (StatusCodes.Status409Conflict, "The resource was modified by someone else. Reload it and try again."),
                _ when HasPostgresError(exception, PostgresErrorCodes.SerializationFailure) =>
                    (StatusCodes.Status409Conflict, "The request conflicted with a concurrent change. Try again."),
                DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "IX_Projects_Name" } } =>
                    (StatusCodes.Status409Conflict, "There's already a project with this name."),
                DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "IX_Labels_NormalizedName" } } =>
                    (StatusCodes.Status409Conflict, LabelsController.NameTakenMessage),
                DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } } =>
                    (StatusCodes.Status409Conflict, "A resource with the same identifying value already exists."),
                _ => (StatusCodes.Status500InternalServerError, "An unexpected error occurred.")
            };

            httpContext.Response.StatusCode = statusCode;

            await httpContext.Response.WriteAsJsonAsync(new ProblemDetails
            {
                Status = statusCode,
                Title = title,
                Instance = httpContext.Request.Path
            }, cancellationToken);

            return true;
        }

        private static bool HasPostgresError(Exception exception, string sqlState)
        {
            for (Exception? current = exception; current != null; current = current.InnerException)
            {
                if (current is PostgresException postgresException && postgresException.SqlState == sqlState)
                    return true;
            }

            return false;
        }
    }
}
