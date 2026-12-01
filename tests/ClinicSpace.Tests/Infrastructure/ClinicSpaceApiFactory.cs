using System.Collections.Concurrent;
using System.Net.Http.Json;
using ClinicSpace.Api.Data;
using ClinicSpace.Api.Services.Email;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace ClinicSpace.Tests.Infrastructure;

/// <summary>
/// Starts the real API in memory against its own throwaway SQL Server database, and captures
/// emails instead of writing them. The database is deleted again when the factory is disposed.
/// </summary>
public class ClinicSpaceApiFactory : WebApplicationFactory<Program>
{
    private readonly string _connectionString = TestDatabase.NewConnectionString();

    public CapturingEmailSender Emails { get; } = new();

    /// <summary>Only the sample-data test turns this on (see SampleDataFactory).</summary>
    protected virtual bool SeedSampleRequests => false;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:ClinicSpace", _connectionString);
        builder.UseSetting("Database:MigrateOnStartup", "true");
        builder.UseSetting("Database:SeedDemoUsers", "true");
        // Tests start with no requests, so each test controls exactly what exists.
        builder.UseSetting("Database:SeedSampleRequests", SeedSampleRequests ? "true" : "false");
        builder.UseSetting("Security:LoginAttemptsPerMinute", "1000");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IEmailSender>();
            services.AddSingleton<IEmailSender>(Emails);
        });
    }

    public override async ValueTask DisposeAsync()
    {
        using (var scope = Services.CreateScope())
        {
            await scope.ServiceProvider.GetRequiredService<ClinicSpaceDbContext>().Database.EnsureDeletedAsync();
        }
        await base.DisposeAsync();
    }

    /// <summary>A client that has fetched a CSRF token and, optionally, signed in.</summary>
    public async Task<ApiClient> CreateApiClientAsync(string? email = null, string? password = null)
    {
        var client = new ApiClient(CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true }));
        await client.RefreshCsrfAsync();
        if (email is not null)
        {
            var response = await client.PostJsonAsync("/api/auth/login", new { email, password });
            response.EnsureSuccessStatusCode();
            await client.RefreshCsrfAsync(); // the token is tied to the signed-in user
        }
        return client;
    }
}

public static class TestDatabase
{
    /// <summary>
    /// Tests use the same SQL Server as the app but a new database each time, e.g.
    /// ClinicSpace_Test_3f2a... Set CLINICSPACE_TEST_SERVER to use a different server.
    /// </summary>
    public static string NewConnectionString()
    {
        var server = Environment.GetEnvironmentVariable("CLINICSPACE_TEST_SERVER") ?? ".";
        return $"Server={server};Database=ClinicSpace_Test_{Guid.NewGuid():N};Trusted_Connection=True;TrustServerCertificate=True";
    }
}

public sealed class CapturingEmailSender : IEmailSender
{
    public ConcurrentQueue<EmailMessage> Sent { get; } = new();
    public bool Fail { get; set; }

    public Task SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        if (Fail) throw new InvalidOperationException("SMTP server unavailable");
        Sent.Enqueue(message);
        return Task.CompletedTask;
    }
}

/// <summary>Wraps HttpClient and adds the X-XSRF-TOKEN header, the same way the React app does.</summary>
public sealed class ApiClient(HttpClient http)
{
    public HttpClient Http { get; } = http;

    public async Task RefreshCsrfAsync()
    {
        var response = await Http.GetAsync("/api/auth/csrf");
        response.EnsureSuccessStatusCode();
        var cookie = response.Headers.GetValues("Set-Cookie")
            .First(c => c.StartsWith("XSRF-TOKEN=", StringComparison.Ordinal));
        var token = Uri.UnescapeDataString(cookie.Split(';')[0]["XSRF-TOKEN=".Length..]);
        Http.DefaultRequestHeaders.Remove("X-XSRF-TOKEN");
        Http.DefaultRequestHeaders.Add("X-XSRF-TOKEN", token);
    }

    public Task<HttpResponseMessage> PostJsonAsync(string url, object body) => Http.PostAsJsonAsync(url, body, TestJson.Options);

    public Task<HttpResponseMessage> GetAsync(string url) => Http.GetAsync(url);

    public async Task<T> GetJsonAsync<T>(string url)
    {
        var response = await Http.GetAsync(url);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<T>(TestJson.Options))!;
    }
}
