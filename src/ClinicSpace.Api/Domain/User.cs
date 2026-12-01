namespace ClinicSpace.Api.Domain;

public class User : IAuditable
{
    public int Id { get; set; }
    public required string Name { get; set; }

    /// <summary>Email address doubles as the username. Stored normalised (lower case) and unique.</summary>
    public required string Email { get; set; }

    /// <summary>PBKDF2 hash produced by ASP.NET Core Identity's PasswordHasher. Never the plain text.</summary>
    public required string PasswordHash { get; set; }

    public UserRole Role { get; set; }
    public bool IsActive { get; set; } = true;

    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }

    public ICollection<ClinicSpaceRequest> Requests { get; set; } = new List<ClinicSpaceRequest>();
}
