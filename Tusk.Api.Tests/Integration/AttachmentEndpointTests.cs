using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Tusk.Api.Dtos.Attachments;
using Tusk.Api.Dtos.Comments;
using Tusk.Api.Dtos.Tickets;
using Tusk.Api.Models;
using Tusk.Api.Models.Enums;
using Tusk.Api.Services.Interfaces;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class AttachmentEndpointTests : IDisposable
    {
        private const string Unavailable = "One of the files is no longer available. Remove it and add it again.";

        private readonly TuskApiFactory _factory = new();

        public void Dispose() => _factory.Dispose();

        private static Task<HttpResponseMessage> PostFileAsync(TestUser user, string fileName = "log.txt", byte[]? content = null)
        {
            var file = new ByteArrayContent(content ?? "hello"u8.ToArray());
            file.Headers.ContentType = new MediaTypeHeaderValue("text/html");
            return user.Client.PostAsync("/api/attachments", new MultipartFormDataContent { { file, "file", fileName } });
        }

        private static async Task<AttachmentDto> UploadAsync(TestUser user, string fileName = "log.txt")
        {
            var response = await PostFileAsync(user, fileName);
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            return (await response.Content.ReadFromJsonAsync<AttachmentDto>())!;
        }

        private async Task<(TestUser Customer, Ticket Ticket)> SeedTicketAsync()
        {
            var admin = await _factory.AddUserAsync("Admin");
            var customer = await _factory.LoginAsNewUserAsync("Customer");
            var project = await _factory.SeedProjectAsync(admin.Id);
            return (customer, await _factory.SeedTicketAsync(project.Id, customer.Id));
        }

        private static string CommentsUrl(Ticket ticket) => $"/api/tickets/{ticket.Id}/comments";

        private static string TicketUrl(Ticket ticket) => $"/api/projects/{ticket.ProjectId}/tickets/{ticket.Id}";

        private static async Task<CommentDto> CommentAsync(TestUser user, Ticket ticket, params Guid[] attachmentIds)
        {
            var response = await user.Client.PostAsJsonAsync(CommentsUrl(ticket), new { message = "See file", attachmentIds });
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            return (await response.Content.ReadFromJsonAsync<CommentDto>())!;
        }

        private static async Task<HttpStatusCode> DownloadStatusAsync(TestUser user, Guid id) =>
            (await user.Client.GetAsync($"/api/attachments/{id}")).StatusCode;

        private bool IsStored(Guid id) => File.Exists(Path.Combine(_factory.AttachmentsPath, id.ToString("N")));

        [Fact]
        public async Task Everything_Returns401_WithoutToken()
        {
            var client = _factory.CreateClient();
            var url = $"/api/attachments/{Guid.NewGuid()}";

            Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/attachments", new MultipartFormDataContent())).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync(url)).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await client.DeleteAsync(url)).StatusCode);
        }

        [Theory]
        [InlineData("photo.PNG", "image/png", "inline")]
        [InlineData("scan.jpg", "image/jpeg", "inline")]
        [InlineData("report.pdf", "application/pdf", "attachment")]
        [InlineData("server.log", "text/plain", "attachment")]
        [InlineData("budget.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "attachment")]
        [InlineData("отчёт за год.zip", "application/zip", "attachment")]
        public async Task Upload_ThenDownload_ReturnsSameFile_TypedByExtension(string fileName, string contentType, string disposition)
        {
            var user = await _factory.LoginAsNewUserAsync("Customer");

            var uploaded = await UploadAsync(user, fileName);
            var download = await user.Client.GetAsync($"/api/attachments/{uploaded.Id}");

            Assert.Equal((fileName, contentType, 5L), (uploaded.FileName, uploaded.ContentType, uploaded.Size));
            Assert.Equal("hello", await download.Content.ReadAsStringAsync());
            Assert.Equal(contentType, download.Content.Headers.ContentType!.MediaType);
            Assert.Equal(disposition, download.Content.Headers.ContentDisposition!.DispositionType);
            Assert.Equal(fileName, download.Content.Headers.ContentDisposition.FileNameStar);
            Assert.Equal("nosniff", download.Headers.GetValues("X-Content-Type-Options").Single());
        }

        [Theory]
        [InlineData("page.html")]
        [InlineData("image.svg")]
        [InlineData("run.exe")]
        [InlineData("photo.png.js")]
        [InlineData("noextension")]
        public async Task Upload_Returns400_ForOtherFileTypes(string fileName)
        {
            var user = await _factory.LoginAsNewUserAsync("Customer");

            var response = await PostFileAsync(user, fileName);

            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            Assert.Contains("can't be added", await response.Content.ReadAsStringAsync());
            Assert.False(await _factory.QueryAsync(db => db.Attachments.AnyAsync()));
        }

        [Fact]
        public async Task Upload_ChecksSize()
        {
            var user = await _factory.LoginAsNewUserAsync("Customer");
            const int limit = 10 * 1024 * 1024;

            var empty = await PostFileAsync(user, content: []);
            var tooBig = await PostFileAsync(user, content: new byte[limit + 1]);
            var largest = await PostFileAsync(user, content: new byte[limit]);

            Assert.Equal("That file is empty.", await empty.Content.ReadAsStringAsync());
            Assert.Equal(HttpStatusCode.BadRequest, tooBig.StatusCode);
            Assert.Equal("That file is too big. Use files up to 10 MB.", await tooBig.Content.ReadAsStringAsync());
            Assert.Equal(HttpStatusCode.Created, largest.StatusCode);
        }

        [Theory]
        [InlineData("../../evil.txt", "evil.txt")]
        [InlineData("C:\\temp\\evil.txt", "evil.txt")]
        public async Task Upload_KeepsOnlyTheFileName(string sent, string expected)
        {
            var user = await _factory.LoginAsNewUserAsync("Customer");

            var uploaded = await UploadAsync(user, sent);

            Assert.Equal(expected, uploaded.FileName);
            Assert.True(IsStored(uploaded.Id));
        }

        [Fact]
        public async Task UnsentFile_IsVisibleOnlyToItsUploader_WhoCanDeleteIt()
        {
            var user = await _factory.LoginAsNewUserAsync("Customer");
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            var file = await UploadAsync(user);

            Assert.Equal(HttpStatusCode.NotFound, await DownloadStatusAsync(admin, file.Id));
            Assert.Equal(HttpStatusCode.NotFound, (await admin.Client.DeleteAsync($"/api/attachments/{file.Id}")).StatusCode);
            Assert.True(IsStored(file.Id));
            Assert.Equal(HttpStatusCode.NoContent, (await user.Client.DeleteAsync($"/api/attachments/{file.Id}")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, await DownloadStatusAsync(user, file.Id));
            Assert.False(IsStored(file.Id));
        }

        [Fact]
        public async Task CommentFile_IsListed_AndOpenOnlyToThoseWhoCanOpenTheTicket()
        {
            var (customer, ticket) = await SeedTicketAsync();
            var agent = await _factory.LoginAsNewUserAsync("Agent");
            var other = await _factory.LoginAsNewUserAsync("Customer");
            var file = await UploadAsync(agent);

            await CommentAsync(agent, ticket, file.Id);

            var comments = await customer.Client.GetFromJsonAsync<List<CommentDto>>(CommentsUrl(ticket));
            Assert.Equal(file.Id, Assert.Single(Assert.Single(comments!).Attachments).Id);
            Assert.Equal(HttpStatusCode.OK, await DownloadStatusAsync(customer, file.Id));
            Assert.Equal(HttpStatusCode.OK, await DownloadStatusAsync(agent, file.Id));
            Assert.Equal(HttpStatusCode.Forbidden, await DownloadStatusAsync(other, file.Id));
            Assert.Equal(HttpStatusCode.NotFound, (await agent.Client.DeleteAsync($"/api/attachments/{file.Id}")).StatusCode);
            Assert.True(IsStored(file.Id));
        }

        [Fact]
        public async Task Comment_NeedsTextOrFiles()
        {
            var (customer, ticket) = await SeedTicketAsync();
            var file = await UploadAsync(customer);

            var nothing = await customer.Client.PostAsJsonAsync(CommentsUrl(ticket), new { message = " " });
            var onlyFile = await customer.Client.PostAsJsonAsync(CommentsUrl(ticket), new { message = "", attachmentIds = new[] { file.Id } });
            var commentUrl = $"{CommentsUrl(ticket)}/{(await onlyFile.Content.ReadFromJsonAsync<CommentDto>())!.Id}";
            var plain = await CommentAsync(customer, ticket);

            Assert.Contains("Enter a message.", await nothing.Content.ReadAsStringAsync());
            Assert.Equal(HttpStatusCode.Created, onlyFile.StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await customer.Client.PutAsJsonAsync(commentUrl, new { message = "Text" })).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await customer.Client.PutAsJsonAsync(commentUrl, new { message = "" })).StatusCode);
            Assert.Equal(HttpStatusCode.BadRequest,
                (await customer.Client.PutAsJsonAsync($"{CommentsUrl(ticket)}/{plain.Id}", new { message = "" })).StatusCode);
        }

        [Fact]
        public async Task CannotUseSomeoneElsesFile_AlreadySentFile_OrMissingFile()
        {
            var (customer, ticket) = await SeedTicketAsync();
            var agent = await _factory.LoginAsNewUserAsync("Agent");
            var theirs = await UploadAsync(agent);
            var sent = await UploadAsync(customer);
            await CommentAsync(customer, ticket, sent.Id);

            foreach (var id in new[] { theirs.Id, sent.Id, Guid.NewGuid() })
            {
                var attachmentIds = new[] { id };
                var responses = new[]
                {
                    await customer.Client.PostAsJsonAsync(CommentsUrl(ticket), new { message = "x", attachmentIds }),
                    await customer.Client.PostAsJsonAsync($"/api/projects/{ticket.ProjectId}/tickets", new { title = "x", priority = 1, attachmentIds }),
                    await customer.Client.PutAsJsonAsync($"{TicketUrl(ticket)}/content", new { title = "x", version = 1, attachmentIds })
                };

                foreach (var response in responses)
                {
                    Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
                    Assert.Equal(Unavailable, await response.Content.ReadAsStringAsync());
                }
            }

            Assert.Equal(1, await _factory.QueryAsync(db => db.Comments.CountAsync()));
            Assert.Equal(1, await _factory.QueryAsync(db => db.Tickets.CountAsync()));
        }

        [Fact]
        public async Task AtMostFiveFiles()
        {
            var (customer, ticket) = await SeedTicketAsync();
            var ids = new List<Guid>();
            for (var i = 0; i < 6; i++) ids.Add((await UploadAsync(customer)).Id);

            var six = await customer.Client.PostAsJsonAsync(CommentsUrl(ticket), new { message = "x", attachmentIds = ids });
            var five = await CommentAsync(customer, ticket, [.. ids.Take(5)]);

            Assert.Equal(HttpStatusCode.BadRequest, six.StatusCode);
            Assert.Contains("Add at most 5 files.", await six.Content.ReadAsStringAsync());
            Assert.Equal(5, five.Attachments.Count);
        }

        [Fact]
        public async Task DeletingComment_DeletesItsFiles()
        {
            var (customer, ticket) = await SeedTicketAsync();
            var file = await UploadAsync(customer);
            var kept = await UploadAsync(customer);
            var comment = await CommentAsync(customer, ticket, file.Id);
            await CommentAsync(customer, ticket, kept.Id);

            await customer.Client.DeleteAsync($"{CommentsUrl(ticket)}/{comment.Id}");

            Assert.False(IsStored(file.Id));
            Assert.True(IsStored(kept.Id));
            Assert.Equal(HttpStatusCode.NotFound, await DownloadStatusAsync(customer, file.Id));
        }

        [Fact]
        public async Task TicketFiles_CanBeAddedOnCreate_ThenChanged()
        {
            var (customer, seeded) = await SeedTicketAsync();
            var agent = await _factory.LoginAsNewUserAsync("Agent");
            var other = await _factory.LoginAsNewUserAsync("Customer");
            var first = await UploadAsync(customer, "first.png");
            var second = await UploadAsync(customer, "second.png");

            var created = await (await customer.Client.PostAsJsonAsync($"/api/projects/{seeded.ProjectId}/tickets", new CreateTicketDto
            {
                Title = "With files",
                Priority = TicketPriority.Low,
                AttachmentIds = [first.Id, second.Id]
            })).Content.ReadFromJsonAsync<TicketDto>();
            Assert.Equal(["first.png", "second.png"], created!.Attachments.Select(a => a.FileName));
            Assert.Equal(HttpStatusCode.Forbidden, await DownloadStatusAsync(other, first.Id));

            var third = await UploadAsync(agent, "third.png");
            var url = $"/api/projects/{seeded.ProjectId}/tickets/{created.Id}/content";
            var stale = await agent.Client.PutAsJsonAsync(url, new { title = "x", version = 9, attachmentIds = Array.Empty<Guid>() });
            Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);
            Assert.True(IsStored(first.Id));

            var changed = await (await agent.Client.PutAsJsonAsync(url, new { title = "x", version = 1, attachmentIds = new[] { second.Id, third.Id } }))
                .Content.ReadFromJsonAsync<TicketDto>();
            Assert.Equal(["second.png", "third.png"], changed!.Attachments.Select(a => a.FileName));
            Assert.False(IsStored(first.Id));
            Assert.Equal(HttpStatusCode.OK, await DownloadStatusAsync(customer, third.Id));

            var untouched = await (await agent.Client.PutAsJsonAsync(url, new { title = "y", version = 2 })).Content.ReadFromJsonAsync<TicketDto>();
            Assert.Equal(2, untouched!.Attachments.Count);
        }

        [Fact]
        public async Task CleanUp_RemovesOldUnsentFiles_AndFilesOfDeletedProjects_ButNothingElse()
        {
            var (customer, ticket) = await SeedTicketAsync();
            var (keeper, keptTicket) = (customer, await _factory.SeedTicketAsync(
                (await _factory.SeedProjectAsync((await _factory.AddUserAsync("Admin")).Id, "Beta")).Id, customer.Id));
            var unsent = await UploadAsync(customer);
            var ofProject = await UploadAsync(customer);
            var sent = await UploadAsync(customer);
            await CommentAsync(customer, ticket, ofProject.Id);
            await CommentAsync(keeper, keptTicket, sent.Id);
            var admin = await _factory.LoginAsNewUserAsync("Admin");
            Assert.Equal(HttpStatusCode.NoContent, (await admin.Client.DeleteAsync($"/api/projects/{ticket.ProjectId}")).StatusCode);
            Assert.Equal(HttpStatusCode.NotFound, await DownloadStatusAsync(customer, ofProject.Id));

            await CleanUpAsync(DateTime.UtcNow.AddMinutes(-5));
            Assert.True(IsStored(unsent.Id) && IsStored(ofProject.Id) && IsStored(sent.Id));

            await CleanUpAsync(DateTime.UtcNow.AddMinutes(5));
            Assert.False(IsStored(unsent.Id));
            Assert.False(IsStored(ofProject.Id));
            Assert.Equal(HttpStatusCode.OK, await DownloadStatusAsync(customer, sent.Id));
            Assert.Equal(1, await _factory.QueryAsync(db => db.Attachments.CountAsync()));
        }

        private async Task CleanUpAsync(DateTime olderThan)
        {
            using var scope = _factory.Services.CreateScope();
            await scope.ServiceProvider.GetRequiredService<IAttachmentService>().CleanUpAsync(olderThan, CancellationToken.None);
        }
    }
}
