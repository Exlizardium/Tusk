using System.Collections.Concurrent;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Tusk.Api.Tests.Infrastructure
{
    public static class StartupFailure
    {
        public static string ReasonOf(WebApplicationFactory<Program> factory, Action<IWebHostBuilder> configure)
        {
            var errors = new LoggedErrors();
            using var app = factory.WithWebHostBuilder(builder =>
            {
                configure(builder);
                builder.ConfigureServices(services => services.AddSingleton<ILoggerProvider>(errors));
            });

            Assert.ThrowsAny<Exception>(() => app.CreateClient());

            return string.Join(Environment.NewLine, errors.Exceptions);
        }

        private sealed class LoggedErrors : ILoggerProvider, ILogger
        {
            public ConcurrentQueue<Exception> Exceptions { get; } = new();

            public ILogger CreateLogger(string categoryName) => this;

            public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

            public bool IsEnabled(LogLevel logLevel) => logLevel >= LogLevel.Error;

            public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
            {
                if (exception is not null)
                    Exceptions.Enqueue(exception);
            }

            public void Dispose()
            {
            }
        }
    }
}
