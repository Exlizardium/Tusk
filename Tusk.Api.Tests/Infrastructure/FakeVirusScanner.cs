using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Tests.Infrastructure
{
    public sealed class FakeVirusScanner : IVirusScanner
    {
        public VirusScanResult Result { get; set; } = VirusScanResult.Clean;

        public Task<VirusScanResult> ScanAsync(Stream content, CancellationToken cancellationToken) => Task.FromResult(Result);
    }
}
