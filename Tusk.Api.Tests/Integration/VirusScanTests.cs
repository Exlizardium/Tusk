using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Text;
using DotNet.Testcontainers.Builders;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Tusk.Api.Services;
using Tusk.Api.Services.Implementations;
using Tusk.Api.Services.Interfaces;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class VirusScanTests : IDisposable
    {
        private const string Marker = "tusk-pretend-virus";

        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        private static ClamAvScanner Scanner(string host, int port, bool enabled = true, int timeoutSeconds = 30) => new(
            Options.Create(new VirusScanOptions
            {
                Enabled = enabled,
                Host = host,
                Port = port,
                Timeout = TimeSpan.FromSeconds(timeoutSeconds)
            }),
            NullLogger<ClamAvScanner>.Instance);

        private static MemoryStream File(string text) => new(Encoding.ASCII.GetBytes(text));

        private static MemoryStream Zip(string text)
        {
            var zip = new MemoryStream();
            using (var archive = new ZipArchive(zip, ZipArchiveMode.Create, leaveOpen: true))
            using (var entry = archive.CreateEntry("inner.txt").Open())
            {
                entry.Write(Encoding.ASCII.GetBytes(text));
            }

            zip.Position = 0;
            return zip;
        }

        [Theory]
        [InlineData(VirusScanResult.Infected, HttpStatusCode.BadRequest, "might contain a virus")]
        [InlineData(VirusScanResult.Unavailable, HttpStatusCode.ServiceUnavailable, "can't check files for viruses")]
        public async Task Upload_StoresNothing_UnlessTheFileIsClean(VirusScanResult result, HttpStatusCode status, string message)
        {
            var user = await _factory.LoginAsNewUserAsync("Customer");
            _factory.VirusScanner.Result = result;

            var response = await UploadTestData.PostAsync(user, 5);

            Assert.Equal(status, response.StatusCode);
            Assert.Contains(message, await response.Content.ReadAsStringAsync());
            Assert.False(await _factory.QueryAsync(db => db.Attachments.AnyAsync()));
            Assert.Empty(Directory.GetFiles(_factory.AttachmentsPath));
        }

        [Fact]
        public void Startup_Fails_WhenTheScannerAddressIsMissing()
        {
            var reason = StartupFailure.ReasonOf(_factory, builder => builder.UseSetting("VirusScan:Host", ""));

            Assert.Contains("VirusScan:Host is not set.", reason);
        }

        [Fact]
        public async Task ClamAv_FindsVirusesInFilesAndZips_AndAcceptsCleanOnes()
        {
            var signature = $"Tusk.Test:0:*:{Convert.ToHexStringLower(Encoding.ASCII.GetBytes(Marker))}\n";
            await using var clamAv = new ContainerBuilder("clamav/clamav:1.5_base-debian-unprivileged")
                .WithEnvironment("CLAMAV_NO_FRESHCLAMD", "true")
                .WithResourceMapping(Encoding.ASCII.GetBytes(signature), "/var/lib/clamav/test.ndb")
                .WithPortBinding(3310, assignRandomHostPort: true)
                .WithWaitStrategy(Wait.ForUnixContainer().UntilCommandIsCompleted("clamdcheck.sh"))
                .Build();
            await clamAv.StartAsync();
            var scanner = Scanner(clamAv.Hostname, clamAv.GetMappedPublicPort(3310));
            var padding = new string('.', 200_000);

            Assert.Equal(VirusScanResult.Clean, await scanner.ScanAsync(File("hello"), CancellationToken.None));
            Assert.Equal(VirusScanResult.Clean, await scanner.ScanAsync(new MemoryStream(new byte[UploadLimits.MaxFileSize]), CancellationToken.None));
            Assert.Equal(VirusScanResult.Infected, await scanner.ScanAsync(File(padding + Marker), CancellationToken.None));
            Assert.Equal(VirusScanResult.Clean, await scanner.ScanAsync(Zip("hello"), CancellationToken.None));
            Assert.Equal(VirusScanResult.Infected, await scanner.ScanAsync(Zip(Marker), CancellationToken.None));
        }

        [Fact]
        public async Task ClamAv_IsUnavailable_WhenNothingListens_OrItNeverAnswers()
        {
            using var silent = new TcpListener(IPAddress.Loopback, 0);
            silent.Start();
            var port = ((IPEndPoint)silent.LocalEndpoint).Port;

            Assert.Equal(VirusScanResult.Unavailable,
                await Scanner("127.0.0.1", port, timeoutSeconds: 1).ScanAsync(File("hello"), CancellationToken.None));

            silent.Stop();
            Assert.Equal(VirusScanResult.Unavailable,
                await Scanner("127.0.0.1", port, timeoutSeconds: 5).ScanAsync(File("hello"), CancellationToken.None));
        }

        [Theory]
        [InlineData("")]
        [InlineData("INSTREAM size limit exceeded. ERROR\0")]
        public async Task ClamAv_IsUnavailable_WhenTheAnswerIsNotAVerdict(string answer)
        {
            using var listener = new TcpListener(IPAddress.Loopback, 0);
            listener.Start();
            var scan = Scanner("127.0.0.1", ((IPEndPoint)listener.LocalEndpoint).Port).ScanAsync(File("hello"), CancellationToken.None);
            using (var client = await listener.AcceptTcpClientAsync())
            {
                await client.GetStream().ReadExactlyAsync(new byte["zINSTREAM\0".Length + 4 + "hello".Length + 4]);
                await client.GetStream().WriteAsync(Encoding.ASCII.GetBytes(answer));
            }

            Assert.Equal(VirusScanResult.Unavailable, await scan);
        }

        [Fact]
        public async Task Scan_StopsWithTheRequest_AndIsSkippedWhenTurnedOff()
        {
            using var silent = new TcpListener(IPAddress.Loopback, 0);
            silent.Start();
            var port = ((IPEndPoint)silent.LocalEndpoint).Port;
            using var request = new CancellationTokenSource(TimeSpan.FromMilliseconds(200));

            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => Scanner("127.0.0.1", port).ScanAsync(File("hello"), request.Token));
            Assert.Equal(VirusScanResult.Clean, await Scanner("", port, enabled: false).ScanAsync(File("hello"), CancellationToken.None));
        }
    }
}
