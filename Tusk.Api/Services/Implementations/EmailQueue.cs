using System.Threading.Channels;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class EmailQueue : IEmailQueue
    {
        private const int Capacity = 1000;

        private readonly Channel<EmailMessage> _channel = Channel.CreateBounded<EmailMessage>(Capacity);
        private readonly ILogger<EmailQueue> _logger;

        public EmailQueue(ILogger<EmailQueue> logger)
        {
            _logger = logger;
        }

        public void Enqueue(EmailMessage message)
        {
            if (!_channel.Writer.TryWrite(message))
                _logger.LogError("The email queue is full; dropped \"{Subject}\" to {To}", message.Subject, message.To);
        }

        public IAsyncEnumerable<EmailMessage> ReadAllAsync(CancellationToken cancellationToken) =>
            _channel.Reader.ReadAllAsync(cancellationToken);
    }
}
