using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class AttachmentCleanupWorker : BackgroundService
    {
        private static readonly TimeSpan Interval = TimeSpan.FromHours(1);
        private static readonly TimeSpan MaxAge = TimeSpan.FromDays(1);

        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<AttachmentCleanupWorker> _logger;

        public AttachmentCleanupWorker(IServiceScopeFactory scopeFactory, ILogger<AttachmentCleanupWorker> logger)
        {
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            using var timer = new PeriodicTimer(Interval);

            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    await scope.ServiceProvider.GetRequiredService<IAttachmentService>()
                        .CleanUpAsync(DateTime.UtcNow - MaxAge, stoppingToken);
                }
                catch (Exception exception) when (exception is not OperationCanceledException)
                {
                    _logger.LogError(exception, "Attachment cleanup failed");
                }
            }
        }
    }
}
