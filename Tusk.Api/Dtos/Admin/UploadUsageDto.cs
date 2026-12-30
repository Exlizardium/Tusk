namespace Tusk.Api.Dtos.Admin
{
    public class UploadUsageDto
    {
        public string UserId { get; set; } = null!;
        public string FullName { get; set; } = null!;
        public string Email { get; set; } = null!;
        public long UsedBytes { get; set; }
        public long LimitBytes { get; set; }
        public DateTime? DoubledUntil { get; set; }
    }
}
