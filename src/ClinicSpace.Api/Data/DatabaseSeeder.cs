using ClinicSpace.Api.Domain;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace ClinicSpace.Api.Data;

/// <summary>
/// Loads the location hierarchy and demo users supplied with the exercise from CSV files.
/// Idempotent: existing rows (matched by name / email) are left untouched, so it is safe to run
/// on every start-up. Passwords are hashed at seed time; plain text is never written to the DB.
/// </summary>
public class DatabaseSeeder(ClinicSpaceDbContext db, IPasswordHasher<User> hasher, ILogger<DatabaseSeeder> logger)
{
    private static readonly string SeedFolder = Path.Combine(AppContext.BaseDirectory, "Data", "Seed");

    public async Task SeedAsync(bool includeDemoUsers, CancellationToken ct = default)
    {
        await SeedLocationsAsync(ct);
        if (includeDemoUsers)
        {
            await SeedUsersAsync(ct);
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

    /// <summary>Minimal CSV reader: the seed files are simple and contain no quoted commas.</summary>
    private static IEnumerable<string[]> ReadCsv(string fileName) =>
        File.ReadLines(Path.Combine(SeedFolder, fileName))
            .Skip(1)
            .Where(line => !string.IsNullOrWhiteSpace(line))
            .Select(line => line.Split(','));
}
