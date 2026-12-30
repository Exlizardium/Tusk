using MailKit.Net.Smtp;
using Microsoft.Extensions.Options;
using MimeKit;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class SmtpEmailSender : IEmailSender
    {
        private const int TimeoutMilliseconds = 15_000;

        private readonly EmailOptions _options;

        public SmtpEmailSender(IOptions<EmailOptions> options)
        {
            _options = options.Value;
        }

        public async Task SendAsync(EmailMessage message, CancellationToken cancellationToken)
        {
            using var mail = new MimeMessage();
            mail.From.Add(new MailboxAddress("Tusk", _options.From));
            mail.To.Add(new MailboxAddress(null, message.To));
            mail.Subject = message.Subject;
            mail.Body = new TextPart("plain") { Text = message.Text };

            using var client = new SmtpClient { Timeout = TimeoutMilliseconds };
            await client.ConnectAsync(_options.Host, _options.Port, _options.Security, cancellationToken);
            if (!string.IsNullOrEmpty(_options.UserName))
                await client.AuthenticateAsync(_options.UserName, _options.Password ?? "", cancellationToken);
            await client.SendAsync(new SmtpSendRequest(mail), cancellationToken);
            await client.DisconnectAsync(quit: true, cancellationToken);
        }
    }
}
