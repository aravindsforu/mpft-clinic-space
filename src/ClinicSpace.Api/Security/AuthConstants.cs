using System.Security.Claims;
using ClinicSpace.Api.Domain;

namespace ClinicSpace.Api.Security;

public static class Policies
{
    public const string AdminOnly = nameof(AdminOnly);
    public const string RequesterOnly = nameof(RequesterOnly);
}

public static class ClaimsPrincipalExtensions
{
    public static int GetUserId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? throw new InvalidOperationException("User is not signed in"));

    public static string GetDisplayName(this ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.Name) ?? string.Empty;

    public static string GetEmail(this ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.Email) ?? string.Empty;

    public static bool IsAdmin(this ClaimsPrincipal user) => user.IsInRole(nameof(UserRole.Admin));

    public static ClaimsPrincipal ToPrincipal(this User user, string authenticationScheme) =>
        new(new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Name),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role.ToString()),
        ], authenticationScheme));
}
