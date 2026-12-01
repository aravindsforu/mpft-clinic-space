using System.Security.Claims;
using ClinicSpace.Api.Domain;
using ClinicSpace.Api.Security;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

namespace ClinicSpace.Api.Endpoints;

public static class AuthEndpoints
{
    public static RouteGroupBuilder MapAuthEndpoints(this RouteGroupBuilder api)
    {
        var auth = api.MapGroup("/auth").WithTags("Auth");

        // Issues the CSRF token. The SPA calls this on load and again after sign-in/out, because
        // the token is bound to the current user identity.
        auth.MapGet("/csrf", (IAntiforgery antiforgery, HttpContext http) =>
        {
            AntiforgeryFilter.IssueToken(antiforgery, http);
            return Results.NoContent();
        }).AllowAnonymous();

        auth.MapPost("/login", async (LoginRequest body, IUserAuthenticator authenticator, HttpContext http,
            ILogger<LoginRequest> logger, CancellationToken ct) =>
        {
            if (Validation.Validate(body) is { } invalid) return invalid;

            var user = await authenticator.AuthenticateAsync(body.Email!, body.Password!, ct);
            if (user is null)
            {
                logger.LogWarning("Failed sign-in attempt");
                // Deliberately vague: do not reveal whether the email address exists.
                return Results.Problem(statusCode: StatusCodes.Status401Unauthorized,
                    title: "The email address or password is incorrect");
            }

            await http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,
                user.ToPrincipal(CookieAuthenticationDefaults.AuthenticationScheme));
            logger.LogInformation("User {UserId} signed in", user.Id);

            return Results.Ok(new UserDto(user.Id, user.Name, user.Email, user.Role));
        })
        .AllowAnonymous()
        .RequireRateLimiting("login");

        auth.MapPost("/logout", async (HttpContext http) =>
        {
            await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.NoContent();
        }).AllowAnonymous();

        // Who am I? Used by the SPA to restore the session after a page refresh.
        auth.MapGet("/me", (ClaimsPrincipal user) => Results.Ok(new UserDto(
            user.GetUserId(), user.GetDisplayName(), user.GetEmail(),
            Enum.Parse<UserRole>(user.FindFirstValue(ClaimTypes.Role)!))));

        return api;
    }
}
