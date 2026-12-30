namespace Tusk.Api.Services.Interfaces
{
    public interface IVirusScanner
    {
        Task<VirusScanResult> ScanAsync(Stream content, CancellationToken cancellationToken);
    }

    public enum VirusScanResult
    {
        Clean,
        Infected,
        Unavailable
    }
}
