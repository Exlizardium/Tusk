namespace Tusk.Api.Services.Interfaces
{
    public interface IFileStorage
    {
        Task SaveAsync(Guid id, Stream content, CancellationToken cancellationToken);
        Stream? OpenRead(Guid id);
        void Delete(Guid id);
        IEnumerable<Guid> GetIdsSavedBefore(DateTime time);
    }
}
