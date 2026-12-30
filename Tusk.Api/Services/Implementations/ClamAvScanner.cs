using System.Buffers.Binary;
using System.Net.Sockets;
using System.Text;
using Microsoft.Extensions.Options;
using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class ClamAvScanner : IVirusScanner
    {
        private const int ChunkSize = 64 * 1024;
        private const int LengthSize = sizeof(int);

        private readonly VirusScanOptions _options;
        private readonly ILogger<ClamAvScanner> _logger;

        public ClamAvScanner(IOptions<VirusScanOptions> options, ILogger<ClamAvScanner> logger)
        {
            _options = options.Value;
            _logger = logger;
        }

        public async Task<VirusScanResult> ScanAsync(Stream content, CancellationToken cancellationToken)
        {
            if (!_options.Enabled) return VirusScanResult.Clean;

            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(_options.Timeout);

            string reply;
            try
            {
                reply = await SendAsync(content, timeout.Token);
            }
            catch (Exception exception) when (!cancellationToken.IsCancellationRequested
                && exception is SocketException or IOException or OperationCanceledException)
            {
                _logger.LogError(exception, "Could not reach the virus scanner at {Host}:{Port}", _options.Host, _options.Port);
                return VirusScanResult.Unavailable;
            }

            if (reply == "stream: OK") return VirusScanResult.Clean;

            if (reply.EndsWith(" FOUND"))
            {
                _logger.LogWarning("The virus scanner refused a file: {Reply}", reply);
                return VirusScanResult.Infected;
            }

            _logger.LogError("The virus scanner could not check a file: {Reply}", reply);
            return VirusScanResult.Unavailable;
        }

        private async Task<string> SendAsync(Stream content, CancellationToken cancellationToken)
        {
            using var client = new TcpClient();
            await client.ConnectAsync(_options.Host, _options.Port, cancellationToken);
            await using var connection = client.GetStream();

            await connection.WriteAsync("zINSTREAM\0"u8.ToArray(), cancellationToken);

            var buffer = new byte[LengthSize + ChunkSize];
            int length;
            do
            {
                length = await content.ReadAsync(buffer.AsMemory(LengthSize), cancellationToken);
                BinaryPrimitives.WriteInt32BigEndian(buffer, length);
                await connection.WriteAsync(buffer.AsMemory(0, LengthSize + length), cancellationToken);
            }
            while (length > 0);

            using var reader = new StreamReader(connection, Encoding.UTF8);
            return (await reader.ReadToEndAsync(cancellationToken)).TrimEnd('\0', '\n');
        }
    }
}
