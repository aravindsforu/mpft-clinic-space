using Microsoft.AspNetCore.Antiforgery;

namespace ClinicSpace.Api.Security;

/// <summary>
/// CSRF protection for the cookie-authenticated JSON API. State-changing requests must echo the
/// antiforgery token (issued via the readable XSRF-TOKEN cookie) in the X-XSRF-TOKEN header.
/// A malicious site can make the browser send our auth cookie but cannot read our cookie to
/// copy the token into a header. SameSite=Strict on the auth cookie is a second layer.
/// </summary>
public class AntiforgeryFilter(IAntiforgery antiforgery) : IEndpointFilter
{
    public const string HeaderName = "X-XSRF-TOKEN";
    public const string CookieName = "XSRF-TOKEN";

    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var http = context.HttpContext;
        if (HttpMethods.IsGet(http.Request.Method) || HttpMethods.IsHead(http.Request.Method) || HttpMethods.IsOptions(http.Request.Method))
            return await next(context);

        try
        {
            await antiforgery.ValidateRequestAsync(http);
        }
        catch (AntiforgeryValidationException)
        {
            return Results.Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Invalid or missing antiforgery token",
                detail: "Refresh the page and try again.");
        }

        return await next(context);
    }

    /// <summary>Issues a fresh token pair and exposes the request token to JavaScript via a cookie.</summary>
    public static void IssueToken(IAntiforgery antiforgery, HttpContext http)
    {
        var tokens = antiforgery.GetAndStoreTokens(http);
        http.Response.Cookies.Append(CookieName, tokens.RequestToken!, new CookieOptions
        {
            HttpOnly = false, // must be readable by the SPA
            SameSite = SameSiteMode.Strict,
            Secure = http.Request.IsHttps,
            Path = "/",
        });
    }
}
