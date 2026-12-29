
namespace Tusk.Api.Dtos.Attachments
{
    public class AttachmentDto
    {
        public const int MaxPerItem = 5;
        public const string TooManyMessage = "Add at most 5 files.";

        public Guid Id { get; set; }
        public string FileName { get; set; } = null!;
        public string ContentType { get; set; } = null!;
        public long Size { get; set; }
    }
}
