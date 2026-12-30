using System.Threading.Channels;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Tests.Infrastructure
{
    public sealed class RecordingEmailSender : IEmailSender
    {
        private readonly Channel<EmailMessage> _sent = Channel.CreateUnbounded<EmailMessage>();
        private int _attempts;

        public int Attempts => _attempts;

        public Func<EmailMessage, int, bool> ShouldFail { get; set; } = (_, _) => false;

        public Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
        {
            var attempt = Interlocked.Increment(ref _attempts);
            if (ShouldFail(message, attempt))
                throw new IOException("The mail server is not available.");

            return _sent.Writer.WriteAsync(message, cancellationToken).AsTask();
        }

        public async Task<EmailMessage> WaitForNextAsync()
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            return await _sent.Reader.ReadAsync(timeout.Token);
        }
    }
}
