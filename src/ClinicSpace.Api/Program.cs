using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using ClinicSpace.Api.Data;
using ClinicSpace.Api.Domain;
using ClinicSpace.Api.Endpoints;
using ClinicSpace.Api.Security;
using ClinicSpace.Api.Services.Email;
using ClinicSpace.Api.Services.Locations;
using ClinicSpace.Api.Services.Notifications;
using ClinicSpace.Api.Services.Requests;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// ---- Database ---------------------------------------------------------------
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddDbContext<ClinicSpaceDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("ClinicSpace")));
builder.Services.AddScoped<DatabaseSeeder>();

// ---- Application services ---------------------------------------------------
builder.Services.AddScoped<IRequestService, RequestService>();
builder.Services.AddScoped<ILocationService, LocationService>();
builder.Services.AddScoped<IRequestNotifier, RequestNotifier>();
builder.Services.Configure<EmailOptions>(builder.Configuration.GetSection(EmailOptions.SectionName));
builder.Services.AddScoped<IEmailSender, SmtpEmailSender>();

// ---- API plumbing -------------------------------------------------------------
// Enums go over JSON as text ("Submitted"), not numbers.
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddAntiforgery(o =>
{
    o.HeaderName = AntiforgeryFilter.HeaderName;
    o.Cookie.Name = "ClinicSpace.Antiforgery";
    o.Cookie.SameSite = SameSiteMode.Strict;
});

// ---- Sign-in and roles --------------------------------------------------------
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddScoped<IUserAuthenticator, UserAuthenticator>();

builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "ClinicSpace.Auth";
        options.Cookie.HttpOnly = true;                // JavaScript can't read it
        options.Cookie.SameSite = SameSiteMode.Strict; // not sent from other sites
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.ExpireTimeSpan = TimeSpan.FromMinutes(30);
        options.SlidingExpiration = true;

        // This is an API, so answer 401/403 instead of redirecting to a login page.
        options.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; };
        options.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy(Policies.AdminOnly, p => p.RequireRole(nameof(UserRole.Admin)))
    .AddPolicy(Policies.RequesterOnly, p => p.RequireRole(nameof(UserRole.Requester)))
    // Every endpoint needs a signed-in user unless it says AllowAnonymous.
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

// Limit sign-in attempts per IP address to slow down password guessing.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = builder.Configuration.GetValue("Security:LoginAttemptsPerMinute", 10),
            Window = TimeSpan.FromMinutes(1),
        }));
});

var app = builder.Build();

// ---- Create the database and load seed data (Development only) ----------------
if (app.Configuration.GetValue("Database:MigrateOnStartup", false))
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<ClinicSpaceDbContext>().Database.MigrateAsync();
    await scope.ServiceProvider.GetRequiredService<DatabaseSeeder>()
        .SeedAsync(
            includeDemoUsers: app.Configuration.GetValue("Database:SeedDemoUsers", false),
            includeSampleRequests: app.Configuration.GetValue("Database:SeedSampleRequests", false));
}

// ---- HTTP pipeline -----------------------------------------------------------
app.UseExceptionHandler(); // unhandled errors become a Problem Details response, no stack trace
app.UseStatusCodePages();
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.Use(async (context, next) =>
{
    var headers = context.Response.Headers;
    headers.XContentTypeOptions = "nosniff";
    headers.XFrameOptions = "DENY";
    headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    headers.ContentSecurityPolicy =
        "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; form-action 'self'";
    await next();
});

// Serves the built React app from wwwroot (after `npm run build`).
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

var api = app.MapGroup("/api").AddEndpointFilter<AntiforgeryFilter>();
api.MapAuthEndpoints();
api.MapLocationEndpoints();
api.MapRequestEndpoints();
api.MapGet("/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();
// An unknown /api address is a JSON 404, never the React page.
api.Map("/{**rest}", () => Results.Problem(statusCode: StatusCodes.Status404NotFound, title: "Not found")).AllowAnonymous();

if (app.Environment.IsDevelopment())
    app.MapOpenApi().AllowAnonymous(); // GET /openapi/v1.json

// Any other address (e.g. /requests/12) is a React page.
app.MapFallbackToFile("index.html").AllowAnonymous();

app.Run();

// Lets the test project start the app in memory.
public partial class Program;
