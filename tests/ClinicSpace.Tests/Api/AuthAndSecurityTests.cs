using System.Net;
using System.Net.Http.Json;
using ClinicSpace.Api.Domain;
using ClinicSpace.Tests.Infrastructure;
using Microsoft.AspNetCore.Mvc;

namespace ClinicSpace.Tests.Api;

public class AuthAndSecurityTests(ClinicSpaceApiFactory factory) : IClassFixture<ClinicSpaceApiFactory>
{
    private sealed record UserResponse(int Id, string Name, string Email, UserRole Role);

    [Fact]
    public async Task Login_with_valid_credentials_returns_user_and_role()
    {
        var client = await factory.CreateApiClientAsync();

        var response = await client.PostJsonAsync("/api/auth/login",
            new { email = "PAT.JONES@example.nhs.uk", password = Users.AdminPassword });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var user = await response.Content.ReadFromJsonAsync<UserResponse>(TestJson.Options);
        Assert.Equal("Pat Jones", user!.Name);
        Assert.Equal(UserRole.Admin, user.Role);
        Assert.Contains(response.Headers.GetValues("Set-Cookie"), c => c.StartsWith("ClinicSpace.Auth=") && c.Contains("httponly"));
    }

    [Theory]
    [InlineData(Users.Requester, "wrong-password")]
    [InlineData("nobody@example.nhs.uk", "Password123!")]
    public async Task Login_failure_returns_401_without_revealing_which_part_was_wrong(string email, string password)
    {
        var client = await factory.CreateApiClientAsync();

        var response = await client.PostJsonAsync("/api/auth/login", new { email, password });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal("The email address or password is incorrect", problem!.Title);
    }

    [Fact]
    public async Task Login_with_missing_fields_returns_validation_errors()
    {
        var client = await factory.CreateApiClientAsync();

        var response = await client.PostJsonAsync("/api/auth/login", new { email = "", password = "" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ValidationProblemDetails>();
        Assert.Contains("email", problem!.Errors.Keys);
        Assert.Contains("password", problem.Errors.Keys);
    }

    [Theory]
    [InlineData("/api/auth/me")]
    [InlineData("/api/requests/mine")]
    [InlineData("/api/admin/requests")]
    [InlineData("/api/locations/regions")]
    public async Task Protected_endpoints_return_401_when_not_signed_in(string url)
    {
        var client = factory.CreateClient();

        var response = await client.GetAsync(url);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task State_changing_request_without_csrf_token_is_rejected()
    {
        var client = factory.CreateClient(); // no X-XSRF-TOKEN header

        var response = await client.PostAsJsonAsync("/api/auth/login",
            new { email = Users.Requester, password = Users.RequesterPassword });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal("Invalid or missing antiforgery token", problem!.Title);
    }

    [Fact]
    public async Task Requester_cannot_use_admin_endpoints()
    {
        var client = await factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);

        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/admin/requests")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden,
            (await client.PostJsonAsync("/api/admin/requests/1/decision", new { decision = "Accepted" })).StatusCode);
    }

    [Fact]
    public async Task Admin_cannot_create_requests()
    {
        var client = await factory.CreateApiClientAsync(Users.Admin, Users.AdminPassword);

        var response = await client.PostJsonAsync("/api/requests", Requests.Valid());

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Logout_ends_the_session()
    {
        var client = await factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/auth/me")).StatusCode);

        (await client.PostJsonAsync("/api/auth/logout", new { })).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Unknown_api_route_returns_json_404_not_the_spa()
    {
        var client = await factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);

        var response = await client.GetAsync("/api/does-not-exist");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Responses_include_security_headers()
    {
        var response = await factory.CreateClient().GetAsync("/api/health");

        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("DENY", response.Headers.GetValues("X-Frame-Options").Single());
        Assert.Contains("default-src 'self'", response.Headers.GetValues("Content-Security-Policy").Single());
    }
}
