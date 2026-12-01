using ClinicSpace.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace ClinicSpace.Api.Services.Locations;

public sealed record LookupItem(int Id, string Name);

public interface ILocationService
{
    Task<IReadOnlyList<LookupItem>> GetRegionsAsync(CancellationToken ct = default);
    Task<IReadOnlyList<LookupItem>> GetSitesAsync(int regionId, CancellationToken ct = default);
    Task<IReadOnlyList<LookupItem>> GetBuildingsAsync(int siteId, CancellationToken ct = default);
}

public class LocationService(ClinicSpaceDbContext db) : ILocationService
{
    public async Task<IReadOnlyList<LookupItem>> GetRegionsAsync(CancellationToken ct = default) =>
        await db.Regions.OrderBy(r => r.Name).Select(r => new LookupItem(r.Id, r.Name)).ToListAsync(ct);

    public async Task<IReadOnlyList<LookupItem>> GetSitesAsync(int regionId, CancellationToken ct = default) =>
        await db.Sites.Where(s => s.RegionId == regionId).OrderBy(s => s.Name)
            .Select(s => new LookupItem(s.Id, s.Name)).ToListAsync(ct);

    public async Task<IReadOnlyList<LookupItem>> GetBuildingsAsync(int siteId, CancellationToken ct = default) =>
        await db.Buildings.Where(b => b.SiteId == siteId).OrderBy(b => b.Name)
            .Select(b => new LookupItem(b.Id, b.Name)).ToListAsync(ct);
}
