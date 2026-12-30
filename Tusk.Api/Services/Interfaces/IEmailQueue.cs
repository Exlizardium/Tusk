namespace Tusk.Api.Services.Interfaces
{
    public interface IEmailQueue
    {
        void Enqueue(EmailMessage message);
        IAsyncEnumerable<EmailMessage> ReadAllAsync(CancellationToken cancellationToken);
    }
}
