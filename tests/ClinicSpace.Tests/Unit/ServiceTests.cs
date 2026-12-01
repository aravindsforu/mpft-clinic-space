using ClinicSpace.Api.Data;
using ClinicSpace.Api.Domain;
using ClinicSpace.Api.Services.Notifications;
using ClinicSpace.Api.Services.Requests;
using ClinicSpace.Tests.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace ClinicSpace.Tests.Unit;

/// <summary>Tests of the data layer, seeding and email content, without HTTP.</summary>
public class ServiceTests : IDisposable
{
    private readonly ClinicSpaceDbContext _db;

    public ServiceTests()
    {
        _db = new ClinicSpaceDbContext(
            new DbContextOptionsBuilder<ClinicSpaceDbContext>().UseSqlServer(TestDatabase.NewConnectionString()).Options,
            TimeProvider.System);
        _db.Database.Migrate(); // runs the real migrations, so they get tested too
    }

    public void Dispose()
    {
        _db.Database.EnsureDeleted();
        _db.Dispose();
    }

    private DatabaseSeeder Seeder() =>
        new(_db, new PasswordHasher<User>(), TimeProvider.System, NullLogger<DatabaseSeeder>.Instance);

    [Fact]
    public async Task Seeder_loads_exercise_data_and_is_idempotent()
    {
        await Seeder().SeedAsync(includeDemoUsers: true);
        await Seeder().SeedAsync(includeDemoUsers: true);

        Assert.Equal(11, await _db.Regions.CountAsync());
        Assert.Equal(22, await _db.Sites.CountAsync());
        Assert.Equal(44, await _db.Buildings.CountAsync());
        Assert.Equal(14, await _db.Users.CountAsync());
        Assert.Equal(4, await _db.Users.CountAsync(u => u.Role == UserRole.Admin));
    }

    [Fact]
    public async Task Seeded_passwords_are_hashed_and_verifiable()
    {
        await Seeder().SeedAsync(includeDemoUsers: true);
        var user = await _db.Users.SingleAsync(u => u.Email == "riley.green@example.nhs.uk");

        Assert.DoesNotContain("Password123!", user.PasswordHash);
        Assert.Equal(PasswordVerificationResult.Success,
            new PasswordHasher<User>().VerifyHashedPassword(user, user.PasswordHash, "Password123!"));
    }

    [Fact]
    public async Task Audit_timestamps_are_set_on_create_and_update()
    {
        await Seeder().SeedAsync(includeDemoUsers: false);
        var user = new User { Name = "Test", Email = "t@example.nhs.uk", PasswordHash = "x", Role = UserRole.Requester };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        var created = user.CreatedAtUtc;

        Assert.NotEqual(default, created);
        Assert.Equal(created, user.UpdatedAtUtc);

        await Task.Delay(20);
        user.Name = "Renamed";
        await _db.SaveChangesAsync();

        Assert.Equal(created, user.CreatedAtUtc);
        Assert.True(user.UpdatedAtUtc > created);
    }

    [Fact]
    public async Task Database_rejects_end_before_start_even_if_service_is_bypassed()
    {
        await Seeder().SeedAsync(includeDemoUsers: true);
        _db.Requests.Add(new ClinicSpaceRequest
        {
            RequesterId = _db.Users.First(u => u.Role == UserRole.Requester).Id, BuildingId = _db.Buildings.First().Id, CostCode = "X1", BudgetHolderName = "A", BudgetHolderEmail = "a@b.uk",
            StartLocal = new DateTime(2030, 1, 1, 10, 0, 0), EndLocal = new DateTime(2030, 1, 1, 9, 0, 0),
        });

        await Assert.ThrowsAsync<DbUpdateException>(() => _db.SaveChangesAsync());
    }

    [Theory]
    [InlineData(RequestStatus.Accepted, "accepted")]
    [InlineData(RequestStatus.Rejected, "rejected")]
    public void Decision_email_names_the_outcome_and_links_to_the_request(RequestStatus status, string word)
    {
        var email = RequestNotifier.BuildDecisionEmail(Detail(status, comment: "Room 2"), "http://localhost:5173/");

        Assert.Equal("riley.green@example.nhs.uk", email.ToAddress);
        Assert.Equal($"Clinic space request CSR-00007 has been {word}", email.Subject);
        Assert.Contains("http://localhost:5173/requests/7", email.TextBody);
        Assert.Contains("Room 2", email.TextBody);
    }

    [Fact]
    public void Decision_email_html_encodes_user_supplied_text()
    {
        var email = RequestNotifier.BuildDecisionEmail(
            Detail(RequestStatus.Rejected, comment: "<script>alert(1)</script>"), "http://localhost");

        Assert.DoesNotContain("<script>", email.HtmlBody);
        Assert.Contains("&lt;script&gt;", email.HtmlBody);
    }

    private static RequestDetail Detail(RequestStatus status, string? comment) => new(
        7, 5, "Riley Green", "riley.green@example.nhs.uk", "MPFT-4410", "Dr Ann Lee", "ann.lee@example.nhs.uk",
        "Staffordshire", "Stafford Community Health Hub", "Alder House",
        new DateTime(2030, 3, 4, 9, 0, 0), new DateTime(2030, 3, 4, 12, 30, 0),
        true, false, null, DateTime.UtcNow, status, "Pat Jones", DateTime.UtcNow, comment, DateTime.UtcNow, DateTime.UtcNow);
}
