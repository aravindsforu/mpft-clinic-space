using ClinicSpace.Api.Data;
using ClinicSpace.Api.Domain;
using ClinicSpace.Api.Services.Requests;
using ClinicSpace.Tests.Infrastructure;
using Microsoft.Extensions.DependencyInjection;

namespace ClinicSpace.Tests.Api;

/// <summary>The same app, but with the development sample requests switched on.</summary>
public sealed class SampleDataFactory : ClinicSpaceApiFactory
{
    protected override bool SeedSampleRequests => true;
}

/// <summary>Checks the sample requests that are loaded in Development for trying the app.</summary>
public class SampleDataTests : IDisposable
{
    private readonly SampleDataFactory _factory = new();

    public void Dispose() => _factory.Dispose();

    [Fact]
    public async Task Admin_sees_sample_requests_in_every_status()
    {
        var admin = await _factory.CreateApiClientAsync(Users.Admin, Users.AdminPassword);

        var all = await admin.GetJsonAsync<List<RequestSummary>>("/api/admin/requests");

        Assert.Equal(8, all.Count);
        Assert.Contains(all, r => r.Status == RequestStatus.Submitted);
        Assert.Contains(all, r => r.Status == RequestStatus.Accepted);
        Assert.Contains(all, r => r.Status == RequestStatus.Rejected);
    }

    [Fact]
    public async Task Requester_still_sees_only_their_own_sample_requests()
    {
        var requester = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);

        var mine = await requester.GetJsonAsync<List<RequestSummary>>("/api/requests/mine");

        Assert.Equal(3, mine.Count);
        Assert.All(mine, r => Assert.Equal("Riley Green", r.RequesterName));
    }

    [Fact]
    public async Task Seeding_again_does_not_add_duplicates()
    {
        using var scope = _factory.Services.CreateScope();
        var seeder = scope.ServiceProvider.GetRequiredService<DatabaseSeeder>();

        await seeder.SeedAsync(includeDemoUsers: true, includeSampleRequests: true);

        var admin = await _factory.CreateApiClientAsync(Users.Admin, Users.AdminPassword);
        Assert.Equal(8, (await admin.GetJsonAsync<List<RequestSummary>>("/api/admin/requests")).Count);
    }
}
