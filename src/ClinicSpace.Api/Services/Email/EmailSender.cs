using System.Net;
using System.Net.Mail;
using System.Text;
using Microsoft.Extensions.Options;

namespace ClinicSpace.Api.Services.Email;

public sealed record EmailMessage(string ToAddress, string ToName, string Subject, string TextBody, string HtmlBody);

public interface IEmailSender
{
    Task SendAsync(EmailMessage message, CancellationToken ct = default);
}

public enum EmailDeliveryMode
{
    /// <summary>Write each email as a .eml file to a local folder (development default).</summary>
    Pickup,

    /// <summary>Send through a configured SMTP server (e.g. smtp4dev, Mailpit or a relay).</summary>
    Smtp,
}

public class EmailOptions
{
    public const string SectionName = "Email";

    public EmailDeliveryMode Mode { get; set; } = EmailDeliveryMode.Pickup;
    public string FromAddress { get; set; } = "no-reply@clinicspace.example.nhs.uk";
    public string FromName { get; set; } = "MPFT Clinic Space";

    /// <summary>Folder for .eml files in Pickup mode. Relative paths resolve from the content root.</summary>
    public string PickupDirectory { get; set; } = "App_Data/emails";

    /// <summary>Base URL used to build links back to the application in emails.</summary>
    public string AppBaseUrl { get; set; } = "http://localhost:5264";

    public SmtpSettings Smtp { get; set; } = new();

    public class SmtpSettings
    {
        public string Host { get; set; } = "localhost";
        public int Port { get; set; } = 25;
        public bool EnableSsl { get; set; }
        public string? Username { get; set; }
        public string? Password { get; set; }
    }
}

/// <summary>
/// Sends email with System.Net.Mail. In Pickup mode SmtpClient writes a standards-compliant .eml
/// file instead of connecting to a server, so the exact message that would be sent can be opened
/// in any mail client. Switching to real SMTP is configuration only.
/// </summary>
public class SmtpEmailSender(IOptions<EmailOptions> options, IWebHostEnvironment env, ILogger<SmtpEmailSender> logger)
    : IEmailSender
{
    public async Task SendAsync(EmailMessage message, CancellationToken ct = default)
    {
        var settings = options.Value;

        using var mail = new MailMessage
        {
            From = new MailAddress(settings.FromAddress, settings.FromName),
            Subject = message.Subject,
            Body = message.TextBody,
            BodyEncoding = Encoding.UTF8,
            SubjectEncoding = Encoding.UTF8,
        };
        mail.To.Add(new MailAddress(message.ToAddress, message.ToName));
        mail.AlternateViews.Add(AlternateView.CreateAlternateViewFromString(message.HtmlBody, Encoding.UTF8, "text/html"));

        using var client = new SmtpClient();

        if (settings.Mode == EmailDeliveryMode.Pickup)
        {
            var folder = Path.GetFullPath(settings.PickupDirectory, env.ContentRootPath);
            Directory.CreateDirectory(folder);
            client.DeliveryMethod = SmtpDeliveryMethod.SpecifiedPickupDirectory;
            client.PickupDirectoryLocation = folder;

            await client.SendMailAsync(mail, ct);
            logger.LogInformation("Email '{Subject}' to {To} written to {Folder}", message.Subject, message.ToAddress, folder);
        }
        else
        {
            client.Host = settings.Smtp.Host;
            client.Port = settings.Smtp.Port;
            client.EnableSsl = settings.Smtp.EnableSsl;
            if (!string.IsNullOrEmpty(settings.Smtp.Username))
                client.Credentials = new NetworkCredential(settings.Smtp.Username, settings.Smtp.Password);

            await client.SendMailAsync(mail, ct);
            logger.LogInformation("Email '{Subject}' sent to {To} via {Host}:{Port}",
                message.Subject, message.ToAddress, settings.Smtp.Host, settings.Smtp.Port);
        }
    }
}
