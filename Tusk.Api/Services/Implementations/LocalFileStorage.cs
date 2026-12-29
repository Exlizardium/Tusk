using Tusk.Api.Services.Interfaces;

namespace Tusk.Api.Services.Implementations
{
    public class LocalFileStorage : IFileStorage
    {
        private readonly string _folder;

        public LocalFileStorage(IConfiguration configuration, IHostEnvironment environment)
        {
            _folder = Path.Combine(environment.ContentRootPath, configuration["Attachments:Path"] ?? "App_Data/attachments");
            Directory.CreateDirectory(_folder);
        }

        private string PathOf(Guid id) => Path.Combine(_folder, id.ToString("N"));

        public async Task SaveAsync(Guid id, Stream content, CancellationToken cancellationToken)
        {
            await using var file = new FileStream(PathOf(id), FileMode.CreateNew, FileAccess.Write);
            await content.CopyToAsync(file, cancellationToken);
        }

        public Stream? OpenRead(Guid id)
        {
            var path = PathOf(id);
            return File.Exists(path) ? new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete) : null;
        }

        public void Delete(Guid id) => File.Delete(PathOf(id));

        public IEnumerable<Guid> GetIdsSavedBefore(DateTime time)
        {
            foreach (var file in new DirectoryInfo(_folder).EnumerateFiles())
            {
                if (file.LastWriteTimeUtc < time && Guid.TryParseExact(file.Name, "N", out var id))
                    yield return id;
            }
        }
    }
}
