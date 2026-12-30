using Microsoft.Extensions.Options;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class EmailWorker : BackgroundService
    {
        private const int MaxAttempts = 3;

        private readonly IEmailQueue _queue;
        private readonly IEmailSender _sender;
        private readonly TimeSpan _retryDelay;
        private readonly ILogger<EmailWorker> _logger;

        public EmailWorker(IEmailQueue queue, IEmailSender sender, IOptions<EmailOptions> options, ILogger<EmailWorker> logger)
        {
            _queue = queue;
            _sender = sender;
            _retryDelay = options.Value.RetryDelay;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            await foreach (var message in _queue.ReadAllAsync(stoppingToken))
            {
                await SendWithRetriesAsync(message, stoppingToken);
            }
        }

        private async Task SendWithRetriesAsync(EmailMessage message, CancellationToken stoppingToken)
        {
            for (var attempt = 1; attempt <= MaxAttempts; attempt++)
            {
                try
                {
                    await _sender.SendAsync(message, stoppingToken);
                    return;
                }
                catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
                {
                    if (attempt == MaxAttempts)
                    {
                        _logger.LogError(exception, "Gave up sending \"{Subject}\" to {To}", message.Subject, message.To);
                        return;
                    }

                    _logger.LogWarning(exception, "Sending \"{Subject}\" to {To} failed; trying again", message.Subject, message.To);
                    await Task.Delay(_retryDelay, stoppingToken);
                }
            }
        }
    }
}
