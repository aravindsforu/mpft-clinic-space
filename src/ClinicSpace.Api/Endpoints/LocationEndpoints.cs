using ClinicSpace.Api.Services.Locations;

namespace ClinicSpace.Api.Endpoints;

/// <summary>Read-only reference data that drives the dependent Region → Site → Building selects.</summary>
public static class LocationEndpoints
{
    public static RouteGroupBuilder MapLocationEndpoints(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/locations").WithTags("Locations");

        group.MapGet("/regions", (ILocationService locations, CancellationToken ct) =>
            locations.GetRegionsAsync(ct));

        group.MapGet("/regions/{regionId:int}/sites", (int regionId, ILocationService locations, CancellationToken ct) =>
            locations.GetSitesAsync(regionId, ct));

        group.MapGet("/sites/{siteId:int}/buildings", (int siteId, ILocationService locations, CancellationToken ct) =>
            locations.GetBuildingsAsync(siteId, ct));

        return api;
    }
}
