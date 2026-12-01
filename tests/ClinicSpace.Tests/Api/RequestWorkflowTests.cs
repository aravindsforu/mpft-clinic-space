using System.Net;
using System.Net.Http.Json;
using ClinicSpace.Api.Domain;
using ClinicSpace.Api.Endpoints;
using ClinicSpace.Api.Services.Locations;
using ClinicSpace.Api.Services.Requests;
using ClinicSpace.Tests.Infrastructure;
using Microsoft.AspNetCore.Mvc;

namespace ClinicSpace.Tests.Api;

/// <summary>End-to-end tests of the two user journeys in the brief, through the HTTP API.</summary>
public class RequestWorkflowTests : IDisposable
{
    // A fresh app + database per test class instance keeps tests independent of each other.
    private readonly ClinicSpaceApiFactory _factory = new();

    public void Dispose() => _factory.Dispose();

    private async Task<RequestDetail> CreateRequestAsync(ApiClient requester, Dictionary<string, object?>? body = null)
    {
        var response = await requester.PostJsonAsync("/api/requests", body ?? Requests.Valid());
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<RequestDetail>(TestJson.Options))!;
    }

    [Fact]
    public async Task Full_journey_submit_then_accept_updates_status_and_emails_requester()
    {
        var requester = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);
        var admin = await _factory.CreateApiClientAsync(Users.Admin, Users.AdminPassword);

        // Requester submits: stored as Submitted, with their own details from the account.
        var created = await CreateRequestAsync(requester);
        Assert.Equal(RequestStatus.Submitted, created.Status);
        Assert.Equal("Riley Green", created.RequesterName);
        Assert.Equal("riley.green@example.nhs.uk", created.RequesterEmail);
        Assert.Equal("Alder House", created.BuildingName);
        Assert.Equal("Stafford Community Health Hub", created.SiteName);
        Assert.Equal("Staffordshire", created.RegionName);
        Assert.Equal(new DateTime(2030, 3, 4, 9, 0, 0), created.StartLocal);

        // Appears in My Requests.
        var mine = await requester.GetJsonAsync<List<RequestSummary>>("/api/requests/mine");
        Assert.Contains(mine, r => r.Id == created.Id && r.Status == RequestStatus.Submitted);

        // Admin sees it and accepts it.
        var all = await admin.GetJsonAsync<List<RequestSummary>>("/api/admin/requests");
        Assert.Contains(all, r => r.Id == created.Id);

        var decision = await admin.PostJsonAsync($"/api/admin/requests/{created.Id}/decision",
            new { decision = "Accepted", comment = "Key available from reception." });
        Assert.Equal(HttpStatusCode.OK, decision.StatusCode);
        var result = (await decision.Content.ReadFromJsonAsync<DecisionResponse>(TestJson.Options))!;
        Assert.True(result.NotificationSent);
        Assert.Equal(RequestStatus.Accepted, result.Request.Status);
        Assert.Equal("Pat Jones", result.Request.DecidedByName);

        // Requester's view reflects the new status.
        mine = await requester.GetJsonAsync<List<RequestSummary>>("/api/requests/mine");
        Assert.Equal(RequestStatus.Accepted, mine.Single(r => r.Id == created.Id).Status);

        // Exactly one email, to the requester, naming the request and outcome.
        var email = Assert.Single(_factory.Emails.Sent);
        Assert.Equal("riley.green@example.nhs.uk", email.ToAddress);
        Assert.Contains(created.Reference, email.Subject);
        Assert.Contains("accepted", email.Subject);
        Assert.Contains("Key available from reception.", email.TextBody);
    }

    [Fact]
    public async Task Reject_requires_a_reason_and_sends_rejection_email()
    {
        var requester = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);
        var admin = await _factory.CreateApiClientAsync(Users.Admin, Users.AdminPassword);
        var created = await CreateRequestAsync(requester);

        var noReason = await admin.PostJsonAsync($"/api/admin/requests/{created.Id}/decision", new { decision = "Rejected" });
        Assert.Equal(HttpStatusCode.BadRequest, noReason.StatusCode);
        Assert.Empty(_factory.Emails.Sent);

        var rejected = await admin.PostJsonAsync($"/api/admin/requests/{created.Id}/decision",
            new { decision = "Rejected", comment = "No rooms with a sink are free that morning." });
        Assert.Equal(HttpStatusCode.OK, rejected.StatusCode);

        var detail = await requester.GetJsonAsync<RequestDetail>($"/api/requests/{created.Id}");
        Assert.Equal(RequestStatus.Rejected, detail.Status);
        Assert.Contains("rejected", Assert.Single(_factory.Emails.Sent).Subject);
    }

    [Fact]
    public async Task A_request_can_only_be_decided_once()
    {
        var requester = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);
        var admin = await _factory.CreateApiClientAsync(Users.Admin, Users.AdminPassword);
        var created = await CreateRequestAsync(requester);

        (await admin.PostJsonAsync($"/api/admin/requests/{created.Id}/decision", new { decision = "Accepted" })).EnsureSuccessStatusCode();
        var second = await admin.PostJsonAsync($"/api/admin/requests/{created.Id}/decision",
            new { decision = "Rejected", comment = "Changed my mind" });

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        var detail = await admin.GetJsonAsync<RequestDetail>($"/api/requests/{created.Id}");
        Assert.Equal(RequestStatus.Accepted, detail.Status);
    }

    [Fact]
    public async Task Decision_is_kept_even_if_the_email_fails()
    {
        var requester = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);
        var admin = await _factory.CreateApiClientAsync(Users.Admin, Users.AdminPassword);
        var created = await CreateRequestAsync(requester);
        _factory.Emails.Fail = true;

        var response = await admin.PostJsonAsync($"/api/admin/requests/{created.Id}/decision", new { decision = "Accepted" });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = (await response.Content.ReadFromJsonAsync<DecisionResponse>(TestJson.Options))!;
        Assert.False(result.NotificationSent);
        Assert.Equal(RequestStatus.Accepted, result.Request.Status);
    }

    [Fact]
    public async Task Requester_cannot_see_someone_elses_request()
    {
        var owner = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);
        var other = await _factory.CreateApiClientAsync(Users.OtherRequester, Users.RequesterPassword);
        var created = await CreateRequestAsync(owner);

        var response = await other.GetAsync($"/api/requests/{created.Id}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.DoesNotContain(await other.GetJsonAsync<List<RequestSummary>>("/api/requests/mine"), r => r.Id == created.Id);
    }

    [Fact]
    public async Task Invalid_request_returns_all_errors_together()
    {
        var requester = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);
        var body = Requests.Valid();
        body["costCode"] = "!";
        body["budgetHolderEmail"] = "not-an-email";
        body["endLocal"] = "2030-03-04T08:00"; // before start
        body["termsAccepted"] = false;
        body.Remove("sinkRequired");

        var response = await requester.PostJsonAsync("/api/requests", body);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = (await response.Content.ReadFromJsonAsync<ValidationProblemDetails>())!;
        Assert.Equivalent(
            new[] { "costCode", "budgetHolderEmail", "endLocal", "termsAccepted", "sinkRequired" },
            problem.Errors.Keys);
    }

    [Fact]
    public async Task Building_must_belong_to_the_selected_site_and_region()
    {
        var requester = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);

        // Building 44 (Westfield House, Herefordshire) does not belong to site 1 / region 1.
        var response = await requester.PostJsonAsync("/api/requests", Requests.Valid(regionId: 1, siteId: 1, buildingId: 44));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = (await response.Content.ReadFromJsonAsync<ValidationProblemDetails>())!;
        Assert.Contains("buildingId", problem.Errors.Keys);
    }

    [Fact]
    public async Task Start_time_in_the_past_is_rejected()
    {
        var requester = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);
        var body = Requests.Valid();
        body["startLocal"] = "2020-01-01T09:00";
        body["endLocal"] = "2020-01-01T10:00";

        var response = await requester.PostJsonAsync("/api/requests", body);

        var problem = (await response.Content.ReadFromJsonAsync<ValidationProblemDetails>())!;
        Assert.Contains("startLocal", problem.Errors.Keys);
    }

    [Fact]
    public async Task Admin_list_can_be_filtered_by_status_and_searched()
    {
        var riley = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);
        var alex = await _factory.CreateApiClientAsync(Users.OtherRequester, Users.RequesterPassword);
        var admin = await _factory.CreateApiClientAsync(Users.Admin, Users.AdminPassword);

        var first = await CreateRequestAsync(riley);
        var second = await CreateRequestAsync(alex);
        (await admin.PostJsonAsync($"/api/admin/requests/{first.Id}/decision", new { decision = "Accepted" })).EnsureSuccessStatusCode();

        var submitted = await admin.GetJsonAsync<List<RequestSummary>>("/api/admin/requests?status=Submitted");
        Assert.Equal([second.Id], submitted.Select(r => r.Id));

        var byName = await admin.GetJsonAsync<List<RequestSummary>>("/api/admin/requests?search=alex");
        Assert.Equal([second.Id], byName.Select(r => r.Id));

        var byReference = await admin.GetJsonAsync<List<RequestSummary>>($"/api/admin/requests?search={first.Reference}");
        Assert.Equal([first.Id], byReference.Select(r => r.Id));

        var oldestFirst = await admin.GetJsonAsync<List<RequestSummary>>("/api/admin/requests?sort=OldestFirst");
        Assert.Equal([first.Id, second.Id], oldestFirst.Select(r => r.Id));
    }

    [Fact]
    public async Task Location_endpoints_drive_the_dependent_dropdowns()
    {
        var client = await _factory.CreateApiClientAsync(Users.Requester, Users.RequesterPassword);

        var regions = await client.GetJsonAsync<List<LookupItem>>("/api/locations/regions");
        Assert.Equal(11, regions.Count);

        var staffordshire = regions.Single(r => r.Name == "Staffordshire");
        var sites = await client.GetJsonAsync<List<LookupItem>>($"/api/locations/regions/{staffordshire.Id}/sites");
        Assert.Equal(["Cannock Wellbeing Campus", "Stafford Community Health Hub"], sites.Select(s => s.Name));

        var cannock = sites.Single(s => s.Name == "Cannock Wellbeing Campus");
        var buildings = await client.GetJsonAsync<List<LookupItem>>($"/api/locations/sites/{cannock.Id}/buildings");
        Assert.Equal(["Cedar House", "Hawthorn House"], buildings.Select(b => b.Name));
    }
}
