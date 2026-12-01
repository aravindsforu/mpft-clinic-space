namespace ClinicSpace.Api.Domain;

/// <summary>Entities with created/updated timestamps maintained automatically by the DbContext.</summary>
public interface IAuditable
{
    DateTime CreatedAtUtc { get; set; }
    DateTime UpdatedAtUtc { get; set; }
}
