using System.Net;
using ClinicSpace.Api.Domain;
using ClinicSpace.Api.Services.Email;
using ClinicSpace.Api.Services.Requests;
using Microsoft.Extensions.Options;

namespace ClinicSpace.Api.Services.Notifications;

public interface IRequestNotifier
{
    Task NotifyDecisionAsync(RequestDetail request, CancellationToken ct = default);
}

/// <summary>Builds the decision email. Kept separate from delivery so content can be unit tested.</summary>
public class RequestNotifier(IEmailSender sender, IOptions<EmailOptions> options) : IRequestNotifier
{
    public Task NotifyDecisionAsync(RequestDetail request, CancellationToken ct = default) =>
        sender.SendAsync(BuildDecisionEmail(request, options.Value.AppBaseUrl), ct);

    public static EmailMessage BuildDecisionEmail(RequestDetail r, string appBaseUrl)
    {
        var outcome = r.Status == RequestStatus.Accepted ? "accepted" : "rejected";
        var link = $"{appBaseUrl.TrimEnd('/')}/requests/{r.Id}";
        var location = $"{r.BuildingName}, {r.SiteName}, {r.RegionName}";
        var when = $"{r.StartLocal:ddd d MMM yyyy HH:mm} to {r.EndLocal:ddd d MMM yyyy HH:mm}";

        var subject = $"Clinic space request {r.Reference} has been {outcome}";

        var text = $"""
            Dear {r.RequesterName},

            Your clinic space request {r.Reference} has been {outcome}.

            Location: {location}
            Requested: {when}
            Cost code: {r.CostCode}
            {(r.DecisionComment is null ? "" : $"Comments from {r.DecidedByName}: {r.DecisionComment}\n")}
            View the request: {link}

            This is an automated message from MPFT Clinic Space. Please do not reply.
            """;

        static string E(string? s) => WebUtility.HtmlEncode(s ?? string.Empty);

        var html = $"""
            <!DOCTYPE html>
            <html lang="en"><body style="font-family:Arial,sans-serif;color:#212b32;">
            <h1 style="font-size:20px;color:#005eb8;">MPFT Clinic Space</h1>
            <p>Dear {E(r.RequesterName)},</p>
            <p>Your clinic space request <strong>{E(r.Reference)}</strong> has been <strong>{outcome}</strong>.</p>
            <table cellpadding="4" style="border-collapse:collapse;">
              <tr><th align="left">Location</th><td>{E(location)}</td></tr>
              <tr><th align="left">Requested</th><td>{E(when)}</td></tr>
              <tr><th align="left">Cost code</th><td>{E(r.CostCode)}</td></tr>
              {(r.DecisionComment is null ? "" : $"<tr><th align=\"left\">Comments</th><td>{E(r.DecisionComment)} ({E(r.DecidedByName)})</td></tr>")}
            </table>
            <p><a href="{E(link)}">View the request</a></p>
            <p style="color:#4c6272;font-size:12px;">This is an automated message from MPFT Clinic Space. Please do not reply.</p>
            </body></html>
            """;

        return new EmailMessage(r.RequesterEmail, r.RequesterName, subject, text, html);
    }
}
