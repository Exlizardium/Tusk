using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Tusk.Api.Tests.Infrastructure;

namespace Tusk.Api.Tests.Integration
{
    public sealed class DataProtectionTests : IDisposable
    {
        private readonly TuskApiFactory _factory = new();
        private readonly string _keysPath = Path.Combine(Path.GetTempPath(), $"tusk-keys-{Guid.NewGuid():N}");

        public void Dispose()
        {
            _factory.Dispose();
            if (Directory.Exists(_keysPath)) Directory.Delete(_keysPath, recursive: true);
        }

        private WebApplicationFactory<Program> StartApp() =>
            _factory.WithWebHostBuilder(builder => builder.UseSetting("DataProtection:KeysPath", _keysPath));

        private static IDataProtector ProtectorOf(WebApplicationFactory<Program> app) =>
            app.Services.GetRequiredService<IDataProtectionProvider>().CreateProtector("test");

        [Fact]
        public void Keys_AreKeptInTheConfiguredFolder_SoAnotherInstanceCanReadTheData()
        {
            string protectedText;
            using (var first = StartApp())
                protectedText = ProtectorOf(first).Protect("secret");

            Assert.Single(Directory.GetFiles(_keysPath, "key-*.xml"));

            using var second = StartApp();
            Assert.Equal("secret", ProtectorOf(second).Unprotect(protectedText));
        }
    }
}
