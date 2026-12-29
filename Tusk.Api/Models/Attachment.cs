namespace Tusk.Api.Models
{
    public class Attachment
    {
        public Guid Id { get; set; }

        public string FileName { get; set; } = null!;
        public string ContentType { get; set; } = null!;
        public long Size { get; set; }
        public DateTime CreatedAt { get; set; }

        public string UploadedById { get; set; } = null!;
        public ApplicationUser UploadedBy { get; set; } = null!;

        public int? TicketId { get; set; }
        public Ticket? Ticket { get; set; }

        public int? CommentId { get; set; }
        public Comment? Comment { get; set; }
    }
}
