using System.Security.Claims;
using ClinicSpace.Api.Domain;
using ClinicSpace.Api.Security;
using ClinicSpace.Api.Services.Requests;

namespace ClinicSpace.Api.Endpoints;

public static class RequestEndpoints
{
    public static RouteGroupBuilder MapRequestEndpoints(this RouteGroupBuilder api)
    {
        // ---- Requester ------------------------------------------------------
        var requests = api.MapGroup("/requests").WithTags("Requests");

        requests.MapGet("/mine", async (ClaimsPrincipal user, IRequestService service, CancellationToken ct) =>
                Results.Ok(await service.ListForRequesterAsync(user.GetUserId(), ct)))
            .RequireAuthorization(Policies.RequesterOnly);

        requests.MapPost("/", async (CreateRequestDto body, ClaimsPrincipal user, IRequestService service, CancellationToken ct) =>
            {
                if (Validation.Validate(body) is { } invalid) return invalid;

                var result = await service.CreateAsync(user.GetUserId(), body.ToCommand(), ct);
                if (!result.Succeeded) return Validation.FromServiceErrors(result.Errors);

                var created = await service.GetForUserAsync(result.Value, user.GetUserId(), isAdmin: false, ct);
                return Results.Created($"/api/requests/{result.Value}", created);
            })
            .RequireAuthorization(Policies.RequesterOnly);

        // Shared: requesters see their own, admins see any. Others get 404, not 403, so request
        // IDs belonging to other people cannot be discovered by probing.
        requests.MapGet("/{id:int}", async (int id, ClaimsPrincipal user, IRequestService service, CancellationToken ct) =>
            await service.GetForUserAsync(id, user.GetUserId(), user.IsAdmin(), ct) is { } detail
                ? Results.Ok(detail)
                : Results.Problem(statusCode: StatusCodes.Status404NotFound, title: "Request not found"));

        // ---- Administrator --------------------------------------------------
        var admin = api.MapGroup("/admin/requests").WithTags("Admin").RequireAuthorization(Policies.AdminOnly);

        admin.MapGet("/", async (RequestStatus? status, string? search, RequestSort? sort, IRequestService service, CancellationToken ct) =>
        {
            if (search?.Length > 100) search = search[..100];
            return Results.Ok(await service.ListAllAsync(new RequestListQuery(status, search, sort ?? RequestSort.NewestFirst), ct));
        });

        admin.MapPost("/{id:int}/decision", async (int id, DecisionRequest body, ClaimsPrincipal user, IRequestService service, CancellationToken ct) =>
        {
            if (Validation.Validate(body) is { } invalid) return invalid;

            var result = await service.DecideAsync(id, user.GetUserId(), body.Decision!.Value, body.Comment, ct);
            return result.Outcome switch
            {
                DecisionOutcome.Success => Results.Ok(new DecisionResponse(
                    (await service.GetForUserAsync(id, user.GetUserId(), isAdmin: true, ct))!, result.NotificationSent)),
                DecisionOutcome.NotFound => Results.Problem(statusCode: StatusCodes.Status404NotFound, title: "Request not found"),
                DecisionOutcome.AlreadyDecided => Results.Problem(statusCode: StatusCodes.Status409Conflict, title: result.Error),
                _ => Results.ValidationProblem(new Dictionary<string, string[]> { ["comment"] = [result.Error!] }),
            };
        });

        return api;
    }
}
