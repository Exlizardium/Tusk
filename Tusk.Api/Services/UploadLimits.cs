namespace Tusk.Api.Services
{
    public static class UploadLimits
    {
        public const int MaxFileSize = 10 * 1024 * 1024;
        public const long PerDay = 200L * 1024 * 1024;
        public const long DoubledPerDay = PerDay * 2;
        public const long NearlyUsedUp = PerDay - MaxFileSize;

        public static readonly TimeSpan Day = TimeSpan.FromHours(24);
    }
}
