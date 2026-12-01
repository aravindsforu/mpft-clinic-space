namespace ClinicSpace.Api.Domain;

public class ClinicSpaceRequest : IAuditable
{
    public int Id { get; set; }

    /// <summary>Human-friendly reference shown in the UI and emails, e.g. CSR-00042.</summary>
    public string Reference => FormatReference(Id);

    public int RequesterId { get; set; }
    public User Requester { get; set; } = null!;

    public required string CostCode { get; set; }
    public required string BudgetHolderName { get; set; }
    public required string BudgetHolderEmail { get; set; }

    /// <summary>
    /// Only the building is stored; site and region are reached through it. This keeps the
    /// location hierarchy normalised so a request can never point at a mismatched site/region.
    /// </summary>
    public int BuildingId { get; set; }
    public Building Building { get; set; } = null!;

    /// <summary>Requested start, in UK local time (Europe/London) as entered by the requester.</summary>
    public DateTime StartLocal { get; set; }

    /// <summary>Requested end, in UK local time (Europe/London).</summary>
    public DateTime EndLocal { get; set; }

    public bool SinkRequired { get; set; }
    public bool ClinicalCouchRequired { get; set; }
    public string? AdditionalRequirements { get; set; }

    /// <summary>When the requester ticked the Terms and Conditions box (evidence of acceptance).</summary>
    public DateTime TermsAcceptedAtUtc { get; set; }

    public RequestStatus Status { get; set; } = RequestStatus.Submitted;

    public int? DecidedById { get; set; }
    public User? DecidedBy { get; set; }
    public DateTime? DecidedAtUtc { get; set; }
    public string? DecisionComment { get; set; }

    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }

    public static string FormatReference(int id) => $"CSR-{id:D5}";
}
