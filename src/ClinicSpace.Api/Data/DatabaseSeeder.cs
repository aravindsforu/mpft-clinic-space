using ClinicSpace.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace ClinicSpace.Api.Data;

/// <summary>
/// Loads the location hierarchy and demo users supplied with the exercise from CSV files, and
/// (optionally, for development and demos) a set of sample requests in different statuses.
/// Idempotent: existing rows (matched by name / email) are left untouched, so it is safe to run
/// on every start-up. Passwords are hashed at seed time; plain text is never written to the DB.
/// </summary>
public class DatabaseSeeder(ClinicSpaceDbContext db, IPasswordHasher<User> hasher, TimeProvider clock, ILogger<DatabaseSeeder> logger)
{
    private static readonly string SeedFolder = Path.Combine(AppContext.BaseDirectory, "Data", "Seed");

    public async Task SeedAsync(bool includeDemoUsers, bool includeSampleRequests = false, CancellationToken ct = default)
    {
        await SeedLocationsAsync(ct);
        if (includeDemoUsers)
        {
            await SeedUsersAsync(ct);
            // Sample requests belong to the demo users, so they need them.
            if (includeSampleRequests)
            {
                await SeedSampleRequestsAsync(ct);
            }
        }
    }

    private async Task SeedLocationsAsync(CancellationToken ct)
    {
        var regions = await db.Regions.Include(r => r.Sites).ThenInclude(s => s.Buildings).ToListAsync(ct);
        var added = 0;

        foreach (var row in ReadCsv("locations.csv"))
        {
            var (regionName, siteName, buildingName) = (row[0].Trim(), row[1].Trim(), row[2].Trim());

            var region = regions.FirstOrDefault(r => r.Name == regionName);
            if (region is null)
            {
                region = new Region { Name = regionName };
                regions.Add(region);
                db.Regions.Add(region);
            }

            var site = region.Sites.FirstOrDefault(s => s.Name == siteName);
            if (site is null)
            {
                site = new Site { Name = siteName };
                region.Sites.Add(site);
            }

            if (site.Buildings.All(b => b.Name != buildingName))
            {
                site.Buildings.Add(new Building { Name = buildingName });
                added++;
            }
        }

        await db.SaveChangesAsync(ct);
        if (added > 0) logger.LogInformation("Seeded {Count} buildings", added);
    }

    private async Task SeedUsersAsync(CancellationToken ct)
    {
        var existing = (await db.Users.Select(u => u.Email).ToListAsync(ct)).ToHashSet();
        var added = 0;

        foreach (var row in ReadCsv("users.csv"))
        {
            var email = row[1].Trim().ToLowerInvariant();
            if (existing.Contains(email)) continue;

            var user = new User
            {
                Name = row[0].Trim(),
                Email = email,
                Role = Enum.Parse<UserRole>(row[2].Trim(), ignoreCase: true),
                PasswordHash = string.Empty,
            };
            user.PasswordHash = hasher.HashPassword(user, row[3]);
            db.Users.Add(user);
            added++;
        }

        await db.SaveChangesAsync(ct);
        if (added > 0) logger.LogInformation("Seeded {Count} demo users", added);
    }

    /// <summary>
    /// One sample request. Dates are relative to today, so the samples always look current:
    /// StartInDays is how far ahead the booking is, SubmittedDaysAgo when it was made, and a
    /// decision (if any) is made a day after submission.
    /// </summary>
    private sealed record SampleRequest(
        string RequesterEmail, string Site, string Building,
        int StartInDays, TimeOnly From, TimeOnly To,
        bool Sink, bool Couch, string? Notes,
        string CostCode, string BudgetHolderName, string BudgetHolderEmail,
        int SubmittedDaysAgo, RequestStatus Status = RequestStatus.Submitted,
        string? DecidedByEmail = null, string? Comment = null);

    // A spread of requesters, locations and all three statuses, for trying the app and for demos.
    private static readonly SampleRequest[] SampleRequests =
    [
        new("riley.green@example.nhs.uk", "Stafford Community Health Hub", "Alder House", 7, new(9, 0), new(12, 0),
            true, true, "Weekly podiatry clinic.", "MPFT-4410", "Jo Smith", "jo.smith@example.nhs.uk",
            6, RequestStatus.Accepted, "pat.jones@example.nhs.uk", "Approved. Keys can be collected from main reception."),
        new("riley.green@example.nhs.uk", "Shrewsbury Integrated Care Centre", "Rowan House", 12, new(13, 0), new(17, 0),
            false, true, null, "MPFT-4410", "Jo Smith", "jo.smith@example.nhs.uk",
            5, RequestStatus.Rejected, "aman.singh@example.nhs.uk", "Rowan House is closed for refurbishment that week. Please request Willow House instead."),
        new("sara.khan@example.nhs.uk", "Cannock Wellbeing Campus", "Cedar House", 9, new(10, 0), new(16, 0),
            true, false, "Group session for up to 8 people.", "MPFT-5120", "Lee Patel", "lee.patel@example.nhs.uk",
            4, RequestStatus.Accepted, "sam.taylor@example.nhs.uk"),
        new("jamie.clarke@example.nhs.uk", "Shrewsbury Integrated Care Centre", "Willow House", 16, new(9, 0), new(17, 0),
            true, true, null, "MPFT-6031", "Priya Shah", "priya.shah@example.nhs.uk",
            3, RequestStatus.Rejected, "pat.jones@example.nhs.uk", "Full-day bookings need the budget holder's approval first. Please resubmit once approved."),
        new("alex.evans@example.nhs.uk", "Birmingham South Health Centre", "Linden House", 20, new(8, 30), new(12, 0),
            false, false, "Quiet room preferred for counselling sessions.", "MPFT-3307", "Chris Wood", "chris.wood@example.nhs.uk",
            2),
        new("riley.green@example.nhs.uk", "Birmingham South Health Centre", "Chestnut House", 14, new(9, 30), new(12, 30),
            true, false, null, "MPFT-4410", "Jo Smith", "jo.smith@example.nhs.uk",
            1),
        new("morgan.wood@example.nhs.uk", "Oswestry Community Clinic", "Sycamore House", 5, new(14, 0), new(16, 0),
            false, true, "Wheelchair access needed.", "MPFT-2208", "Sam Ali", "sam.ali@example.nhs.uk",
            1),
        new("casey.hughes@example.nhs.uk", "Stafford Community Health Hub", "Birch House", 25, new(13, 0), new(15, 0),
            false, false, null, "MPFT-7715", "Dana Reid", "dana.reid@example.nhs.uk",
            0),
    ];

    /// <summary>
    /// Adds the sample requests, but only to a database that has no requests at all,
    /// so it never mixes with real data and never adds them twice.
    /// </summary>
    private async Task SeedSampleRequestsAsync(CancellationToken ct)
    {
        if (await db.Requests.AnyAsync(ct)) return;

        var users = await db.Users.ToDictionaryAsync(u => u.Email, ct);
        var buildings = await db.Buildings.Include(b => b.Site)
            .ToDictionaryAsync(b => (b.Site.Name, b.Name), ct);
        var nowUtc = clock.GetUtcNow().UtcDateTime;
        var today = DateOnly.FromDateTime(Services.UkTime.Now(clock));

        // Oldest first, so the references (CSR-00001, ...) follow the order they were made in.
        foreach (var sample in SampleRequests.OrderByDescending(s => s.SubmittedDaysAgo))
        {
            if (!users.TryGetValue(sample.RequesterEmail, out var requester)
                || !buildings.TryGetValue((sample.Site, sample.Building), out var building))
            {
                logger.LogWarning("Skipped a sample request: unknown requester or building");
                continue;
            }

            var day = today.AddDays(sample.StartInDays);
            while (day.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday) day = day.AddDays(1); // clinics run on weekdays
            var submittedUtc = nowUtc.AddDays(-sample.SubmittedDaysAgo).AddHours(-2);
            var decided = sample.Status != RequestStatus.Submitted;
            var decidedUtc = decided ? submittedUtc.AddDays(1) : (DateTime?)null;
            if (decidedUtc > nowUtc) decidedUtc = nowUtc;

            var request = new ClinicSpaceRequest
            {
                RequesterId = requester.Id,
                CostCode = sample.CostCode,
                BudgetHolderName = sample.BudgetHolderName,
                BudgetHolderEmail = sample.BudgetHolderEmail,
                BuildingId = building.Id,
                StartLocal = day.ToDateTime(sample.From),
                EndLocal = day.ToDateTime(sample.To),
                SinkRequired = sample.Sink,
                ClinicalCouchRequired = sample.Couch,
                AdditionalRequirements = sample.Notes,
                TermsAcceptedAtUtc = submittedUtc,
                Status = sample.Status,
                DecidedById = decided && sample.DecidedByEmail is not null ? users[sample.DecidedByEmail].Id : null,
                DecidedAtUtc = decidedUtc,
                DecisionComment = sample.Comment,
            };
            db.Requests.Add(request);
            await db.SaveChangesAsync(ct);

            // SaveChanges stamps Created/Updated with "now"; back-date them to match the story.
            await db.Requests.Where(r => r.Id == request.Id).ExecuteUpdateAsync(s => s
                .SetProperty(r => r.CreatedAtUtc, submittedUtc)
                .SetProperty(r => r.UpdatedAtUtc, decidedUtc ?? submittedUtc), ct);
        }

        logger.LogInformation("Seeded {Count} sample requests", SampleRequests.Length);
    }

    /// <summary>Minimal CSV reader: the seed files are simple and contain no quoted commas.</summary>
    private static IEnumerable<string[]> ReadCsv(string fileName) =>
        File.ReadLines(Path.Combine(SeedFolder, fileName))
            .Skip(1)
            .Where(line => !string.IsNullOrWhiteSpace(line))
            .Select(line => line.Split(','));
}
