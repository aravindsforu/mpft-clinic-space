using ClinicSpace.Api.Domain;

namespace ClinicSpace.Api.Services.Requests;

public sealed record CreateRequestCommand(
    string CostCode,
    string BudgetHolderName,
    string BudgetHolderEmail,
    int RegionId,
    int SiteId,
    int BuildingId,
    DateTime StartLocal,
    DateTime EndLocal,
    bool SinkRequired,
    bool ClinicalCouchRequired,
    string? AdditionalRequirements,
    bool TermsAccepted);

public sealed record RequestSummary(
    int Id,
    string RequesterName,
    string RegionName,
    string SiteName,
    string BuildingName,
    string CostCode,
    DateTime StartLocal,
    DateTime EndLocal,
    RequestStatus Status,
    DateTime CreatedAtUtc)
{
    public string Reference => ClinicSpaceRequest.FormatReference(Id);
}

public sealed record RequestDetail(
    int Id,
    int RequesterId,
    string RequesterName,
    string RequesterEmail,
    string CostCode,
    string BudgetHolderName,
    string BudgetHolderEmail,
    string RegionName,
    string SiteName,
    string BuildingName,
    DateTime StartLocal,
    DateTime EndLocal,
    bool SinkRequired,
    bool ClinicalCouchRequired,
    string? AdditionalRequirements,
    DateTime TermsAcceptedAtUtc,
    RequestStatus Status,
    string? DecidedByName,
    DateTime? DecidedAtUtc,
    string? DecisionComment,
    DateTime CreatedAtUtc,
    DateTime UpdatedAtUtc)
{
    public string Reference => ClinicSpaceRequest.FormatReference(Id);
}

public enum RequestSort
{
    NewestFirst,
    OldestFirst,
    StartSoonest,
}

public sealed record RequestListQuery(RequestStatus? Status = null, string? Search = null, RequestSort Sort = RequestSort.NewestFirst);

public enum DecisionOutcome
{
    Success,
    NotFound,
    AlreadyDecided,
    Invalid,
}

public sealed record DecisionResult(DecisionOutcome Outcome, bool NotificationSent = false, string? Error = null);
