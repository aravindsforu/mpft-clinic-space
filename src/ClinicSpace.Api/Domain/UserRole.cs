namespace ClinicSpace.Api.Domain;

/// <summary>Application roles. Stored as a string so the database stays readable.</summary>
public enum UserRole
{
    Requester = 1,
    Admin = 2,
}
