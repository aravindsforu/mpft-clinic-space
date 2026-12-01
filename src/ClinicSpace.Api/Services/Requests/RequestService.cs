using System.ComponentModel.DataAnnotations;
using ClinicSpace.Api.Data;
using ClinicSpace.Api.Domain;
using ClinicSpace.Api.Services.Notifications;
using Microsoft.EntityFrameworkCore;

namespace ClinicSpace.Api.Services.Requests;

public interface IRequestService
{
    Task<ServiceResult<int>> CreateAsync(int requesterId, CreateRequestCommand command, CancellationToken ct = default);
    Task<IReadOnlyList<RequestSummary>> ListForRequesterAsync(int requesterId, CancellationToken ct = default);
    Task<IReadOnlyList<RequestSummary>> ListAllAsync(RequestListQuery query, CancellationToken ct = default);

    /// <summary>
    /// Returns the request if the caller may see it: admins see all, requesters only their own.
    /// Returns null both when it does not exist and when access is denied, so IDs cannot be probed.
    /// </summary>
    Task<RequestDetail?> GetForUserAsync(int requestId, int userId, bool isAdmin, CancellationToken ct = default);

    Task<DecisionResult> DecideAsync(int requestId, int adminId, RequestStatus decision, string? comment, CancellationToken ct = default);
}

public class RequestService(
    ClinicSpaceDbContext db,
    TimeProvider clock,
    IRequestNotifier notifier,
    ILogger<RequestService> logger) : IRequestService
{
    public const int MaxAdditionalRequirementsLength = 2000;
    public const int MaxDecisionCommentLength = 1000;

    public async Task<ServiceResult<int>> CreateAsync(int requesterId, CreateRequestCommand command, CancellationToken ct = default)
    {
        // The page model validates too (for a good UX), but business rules are enforced here so
        // they hold whichever client calls the service.
        var errors = new Dictionary<string, string>();

        if (!command.TermsAccepted)
            errors[nameof(command.TermsAccepted)] = "You must accept the terms and conditions";

        if (command.EndLocal <= command.StartLocal)
            errors[nameof(command.EndLocal)] = "End date and time must be after the start date and time";

        if (command.StartLocal < UkTime.Now(clock))
            errors[nameof(command.StartLocal)] = "Start date and time must be in the future";

        if (!new EmailAddressAttribute().IsValid(command.BudgetHolderEmail))
            errors[nameof(command.BudgetHolderEmail)] = "Enter a valid budget holder email address";

        // Check the building really belongs to the chosen site and region. The dropdowns are
        // driven by the client so their values cannot be trusted.
        var locationIsValid = await db.Buildings.AnyAsync(b =>
            b.Id == command.BuildingId &&
            b.SiteId == command.SiteId &&
            b.Site.RegionId == command.RegionId, ct);
        if (!locationIsValid)
            errors[nameof(command.BuildingId)] = "Select a building at the chosen site";

        var requesterExists = await db.Users.AnyAsync(u => u.Id == requesterId && u.IsActive && u.Role == UserRole.Requester, ct);
        if (!requesterExists)
            errors[string.Empty] = "Only requesters can submit requests";

        if (errors.Count > 0)
            return ServiceResult<int>.Failure(errors);

        var request = new ClinicSpaceRequest
        {
            RequesterId = requesterId,
            CostCode = command.CostCode.Trim().ToUpperInvariant(),
            BudgetHolderName = command.BudgetHolderName.Trim(),
            BudgetHolderEmail = command.BudgetHolderEmail.Trim().ToLowerInvariant(),
            BuildingId = command.BuildingId,
            StartLocal = command.StartLocal,
            EndLocal = command.EndLocal,
            SinkRequired = command.SinkRequired,
            ClinicalCouchRequired = command.ClinicalCouchRequired,
            AdditionalRequirements = string.IsNullOrWhiteSpace(command.AdditionalRequirements)
                ? null
                : command.AdditionalRequirements.Trim(),
            TermsAcceptedAtUtc = clock.GetUtcNow().UtcDateTime,
            Status = RequestStatus.Submitted,
        };

        db.Requests.Add(request);
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Request {Reference} submitted by user {UserId}", request.Reference, requesterId);
        return ServiceResult<int>.Success(request.Id);
    }

    public async Task<IReadOnlyList<RequestSummary>> ListForRequesterAsync(int requesterId, CancellationToken ct = default) =>
        await ProjectSummaries(db.Requests
                .Where(r => r.RequesterId == requesterId)
                .OrderByDescending(r => r.CreatedAtUtc).ThenByDescending(r => r.Id))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<RequestSummary>> ListAllAsync(RequestListQuery query, CancellationToken ct = default)
    {
        var requests = db.Requests.AsQueryable();

        if (query.Status is { } status)
            requests = requests.Where(r => r.Status == status);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim();
            var pattern = $"%{term}%";

            // Allow searching by reference, e.g. "CSR-00012" or "12".
            var digits = new string(term.Where(char.IsDigit).ToArray());
            int? id = int.TryParse(digits, out var parsed) ? parsed : null;

            requests = requests.Where(r =>
                (id != null && r.Id == id) ||
                EF.Functions.Like(r.Requester.Name, pattern) ||
                EF.Functions.Like(r.Requester.Email, pattern) ||
                EF.Functions.Like(r.CostCode, pattern) ||
                EF.Functions.Like(r.Building.Name, pattern) ||
                EF.Functions.Like(r.Building.Site.Name, pattern) ||
                EF.Functions.Like(r.Building.Site.Region.Name, pattern));
        }

        // Sort on the entity (translatable to SQL) before projecting to the DTO. Id is a
        // tie-breaker so ordering is stable when timestamps are equal.
        requests = query.Sort switch
        {
            RequestSort.OldestFirst => requests.OrderBy(r => r.CreatedAtUtc).ThenBy(r => r.Id),
            RequestSort.StartSoonest => requests.OrderBy(r => r.StartLocal).ThenBy(r => r.Id),
            _ => requests.OrderByDescending(r => r.CreatedAtUtc).ThenByDescending(r => r.Id),
        };

        return await ProjectSummaries(requests).ToListAsync(ct);
    }

    public Task<RequestDetail?> GetForUserAsync(int requestId, int userId, bool isAdmin, CancellationToken ct = default) =>
        db.Requests
            .Where(r => r.Id == requestId && (isAdmin || r.RequesterId == userId))
            .Select(r => new RequestDetail(
                r.Id,
                r.RequesterId,
                r.Requester.Name,
                r.Requester.Email,
                r.CostCode,
                r.BudgetHolderName,
                r.BudgetHolderEmail,
                r.Building.Site.Region.Name,
                r.Building.Site.Name,
                r.Building.Name,
                r.StartLocal,
                r.EndLocal,
                r.SinkRequired,
                r.ClinicalCouchRequired,
                r.AdditionalRequirements,
                r.TermsAcceptedAtUtc,
                r.Status,
                r.DecidedBy != null ? r.DecidedBy.Name : null,
                r.DecidedAtUtc,
                r.DecisionComment,
                r.CreatedAtUtc,
                r.UpdatedAtUtc))
            .FirstOrDefaultAsync(ct);

    public async Task<DecisionResult> DecideAsync(int requestId, int adminId, RequestStatus decision, string? comment, CancellationToken ct = default)
    {
        if (decision is not (RequestStatus.Accepted or RequestStatus.Rejected))
            return new DecisionResult(DecisionOutcome.Invalid, Error: "A decision must be Accepted or Rejected");

        comment = string.IsNullOrWhiteSpace(comment) ? null : comment.Trim();
        if (decision == RequestStatus.Rejected && comment is null)
            return new DecisionResult(DecisionOutcome.Invalid, Error: "Give a reason for rejecting the request");
        if (comment?.Length > MaxDecisionCommentLength)
            return new DecisionResult(DecisionOutcome.Invalid, Error: $"Comments must be {MaxDecisionCommentLength} characters or fewer");

        var isAdmin = await db.Users.AnyAsync(u => u.Id == adminId && u.IsActive && u.Role == UserRole.Admin, ct);
        if (!isAdmin)
            return new DecisionResult(DecisionOutcome.Invalid, Error: "Only administrators can decide requests");

        var now = clock.GetUtcNow().UtcDateTime;

        // Conditional update: only succeeds while the request is still Submitted. If two admins
        // act at the same time, exactly one wins and the other is told it was already decided.
        var updated = await db.Requests
            .Where(r => r.Id == requestId && r.Status == RequestStatus.Submitted)
            .ExecuteUpdateAsync(s => s
                .SetProperty(r => r.Status, decision)
                .SetProperty(r => r.DecidedById, adminId)
                .SetProperty(r => r.DecidedAtUtc, now)
                .SetProperty(r => r.DecisionComment, comment)
                .SetProperty(r => r.UpdatedAtUtc, now), ct);

        if (updated == 0)
        {
            var exists = await db.Requests.AnyAsync(r => r.Id == requestId, ct);
            return exists
                ? new DecisionResult(DecisionOutcome.AlreadyDecided, Error: "This request has already been decided")
                : new DecisionResult(DecisionOutcome.NotFound);
        }

        logger.LogInformation("Request {Reference} {Decision} by admin {AdminId}",
            ClinicSpaceRequest.FormatReference(requestId), decision, adminId);

        // The decision is committed first; a mail failure must not undo it. With more time this
        // would use an outbox table + background sender so failed emails are retried.
        var detail = await GetForUserAsync(requestId, adminId, isAdmin: true, ct);
        try
        {
            await notifier.NotifyDecisionAsync(detail!, ct);
            return new DecisionResult(DecisionOutcome.Success, NotificationSent: true);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to send decision email for request {RequestId}", requestId);
            return new DecisionResult(DecisionOutcome.Success, NotificationSent: false);
        }
    }

    private static IQueryable<RequestSummary> ProjectSummaries(IQueryable<ClinicSpaceRequest> requests) =>
        requests.Select(r => new RequestSummary(
            r.Id,
            r.Requester.Name,
            r.Building.Site.Region.Name,
            r.Building.Site.Name,
            r.Building.Name,
            r.CostCode,
            r.StartLocal,
            r.EndLocal,
            r.Status,
            r.CreatedAtUtc));
}
