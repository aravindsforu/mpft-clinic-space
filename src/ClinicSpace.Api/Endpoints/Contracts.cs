using System.ComponentModel.DataAnnotations;
using ClinicSpace.Api.Domain;
using ClinicSpace.Api.Services.Requests;

namespace ClinicSpace.Api.Endpoints;

// Request/response shapes for the HTTP API. Kept separate from domain entities so the database
// model can change without breaking the front end, and so no internal fields (e.g. password
// hashes) can ever be serialised by accident.

public sealed class LoginRequest
{
    [Required(ErrorMessage = "Enter your email address")]
    [EmailAddress(ErrorMessage = "Enter an email address in the correct format, like name@example.nhs.uk")]
    public string? Email { get; init; }

    [Required(ErrorMessage = "Enter your password")]
    public string? Password { get; init; }
}

public sealed record UserDto(int Id, string Name, string Email, UserRole Role);

public sealed class CreateRequestDto : IValidatableObject
{
    /// <summary>Cross-field rules, reported alongside field errors so the user sees everything at once.</summary>
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (StartLocal is { } start && EndLocal is { } end && end <= start)
            yield return new ValidationResult("End date and time must be after the start date and time", [nameof(EndLocal)]);

        if (!TermsAccepted)
            yield return new ValidationResult("You must accept the terms and conditions", [nameof(TermsAccepted)]);
    }

    [Required(ErrorMessage = "Enter a cost code")]
    [RegularExpression("^[A-Za-z0-9-]{3,20}$", ErrorMessage = "Cost code must be 3 to 20 letters, numbers or hyphens")]
    public string? CostCode { get; init; }

    [Required(ErrorMessage = "Enter the budget holder's name")]
    [StringLength(200, ErrorMessage = "Budget holder name must be 200 characters or fewer")]
    public string? BudgetHolderName { get; init; }

    [Required(ErrorMessage = "Enter the budget holder's email address")]
    [EmailAddress(ErrorMessage = "Enter an email address in the correct format, like name@example.nhs.uk")]
    [StringLength(254)]
    public string? BudgetHolderEmail { get; init; }

    [Required(ErrorMessage = "Select a region")]
    public int? RegionId { get; init; }

    [Required(ErrorMessage = "Select a site")]
    public int? SiteId { get; init; }

    [Required(ErrorMessage = "Select a building")]
    public int? BuildingId { get; init; }

    /// <summary>UK local date/time without offset, e.g. "2026-12-14T09:00".</summary>
    [Required(ErrorMessage = "Enter the start date and time")]
    public DateTime? StartLocal { get; init; }

    [Required(ErrorMessage = "Enter the end date and time")]
    public DateTime? EndLocal { get; init; }

    [Required(ErrorMessage = "Select whether a sink is required")]
    public bool? SinkRequired { get; init; }

    [Required(ErrorMessage = "Select whether a clinical couch is required")]
    public bool? ClinicalCouchRequired { get; init; }

    [StringLength(RequestService.MaxAdditionalRequirementsLength, ErrorMessage = "Additional requirements must be 2000 characters or fewer")]
    public string? AdditionalRequirements { get; init; }

    public bool TermsAccepted { get; init; }

    public CreateRequestCommand ToCommand() => new(
        CostCode!, BudgetHolderName!, BudgetHolderEmail!,
        RegionId!.Value, SiteId!.Value, BuildingId!.Value,
        StartLocal!.Value, EndLocal!.Value,
        SinkRequired!.Value, ClinicalCouchRequired!.Value,
        AdditionalRequirements, TermsAccepted);
}

public sealed class DecisionRequest
{
    [Required(ErrorMessage = "Choose to accept or reject the request")]
    public RequestStatus? Decision { get; init; }

    [StringLength(RequestService.MaxDecisionCommentLength, ErrorMessage = "Comments must be 1000 characters or fewer")]
    public string? Comment { get; init; }
}

public sealed record DecisionResponse(RequestDetail Request, bool NotificationSent);
