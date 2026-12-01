using ClinicSpace.Api.Data;
using ClinicSpace.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace ClinicSpace.Api.Security;

public interface IUserAuthenticator
{
    /// <summary>Returns the user if the email/password pair is valid and the account is active.</summary>
    Task<User?> AuthenticateAsync(string email, string password, CancellationToken ct = default);
}

/// <summary>
/// Lightweight username/password check for the exercise. In production this would be replaced by
/// Microsoft Entra ID (OpenID Connect) and this class would disappear; the rest of the app only
/// depends on the claims it puts in the cookie (user id, name, email, role).
/// </summary>
public class UserAuthenticator(ClinicSpaceDbContext db, IPasswordHasher<User> hasher) : IUserAuthenticator
{
    // Hash of a random value, verified when the email is unknown so the response time does not
    // reveal whether an account exists.
    private static readonly Lazy<string> DummyHash = new(() =>
        new PasswordHasher<User>().HashPassword(null!, Guid.NewGuid().ToString()));

    public async Task<User?> AuthenticateAsync(string email, string password, CancellationToken ct = default)
    {
        var normalised = email.Trim().ToLowerInvariant();
        var user = await db.Users.SingleOrDefaultAsync(u => u.Email == normalised, ct);

        if (user is null)
        {
            hasher.VerifyHashedPassword(null!, DummyHash.Value, password);
            return null;
        }

        var result = hasher.VerifyHashedPassword(user, user.PasswordHash, password);
        if (result == PasswordVerificationResult.Failed || !user.IsActive)
            return null;

        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            // Hashing parameters have been strengthened since this hash was made; upgrade it.
            user.PasswordHash = hasher.HashPassword(user, password);
            await db.SaveChangesAsync(ct);
        }

        return user;
    }
}
