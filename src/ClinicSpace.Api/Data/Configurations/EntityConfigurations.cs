using ClinicSpace.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ClinicSpace.Api.Data.Configurations;

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> b)
    {
        b.Property(u => u.Name).HasMaxLength(200).IsRequired();
        b.Property(u => u.Email).HasMaxLength(254).IsRequired();
        b.HasIndex(u => u.Email).IsUnique();
        b.Property(u => u.PasswordHash).HasMaxLength(500).IsRequired();
        b.Property(u => u.Role).HasConversion<string>().HasMaxLength(20);
    }
}

public class RegionConfiguration : IEntityTypeConfiguration<Region>
{
    public void Configure(EntityTypeBuilder<Region> b)
    {
        b.Property(r => r.Name).HasMaxLength(100).IsRequired();
        b.HasIndex(r => r.Name).IsUnique();
    }
}

public class SiteConfiguration : IEntityTypeConfiguration<Site>
{
    public void Configure(EntityTypeBuilder<Site> b)
    {
        b.Property(s => s.Name).HasMaxLength(150).IsRequired();
        b.HasIndex(s => new { s.RegionId, s.Name }).IsUnique();
        b.HasOne(s => s.Region).WithMany(r => r.Sites).HasForeignKey(s => s.RegionId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class BuildingConfiguration : IEntityTypeConfiguration<Building>
{
    public void Configure(EntityTypeBuilder<Building> b)
    {
        b.Property(x => x.Name).HasMaxLength(150).IsRequired();
        b.HasIndex(x => new { x.SiteId, x.Name }).IsUnique();
        b.HasOne(x => x.Site).WithMany(s => s.Buildings).HasForeignKey(x => x.SiteId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class ClinicSpaceRequestConfiguration : IEntityTypeConfiguration<ClinicSpaceRequest>
{
    public void Configure(EntityTypeBuilder<ClinicSpaceRequest> b)
    {
        b.ToTable("ClinicSpaceRequests", t =>
            t.HasCheckConstraint("CK_ClinicSpaceRequests_EndAfterStart", "[EndLocal] > [StartLocal]"));
        b.Ignore(r => r.Reference);

        b.Property(r => r.CostCode).HasMaxLength(20).IsRequired();
        b.Property(r => r.BudgetHolderName).HasMaxLength(200).IsRequired();
        b.Property(r => r.BudgetHolderEmail).HasMaxLength(254).IsRequired();
        b.Property(r => r.AdditionalRequirements).HasMaxLength(2000);
        b.Property(r => r.DecisionComment).HasMaxLength(1000);
        b.Property(r => r.Status).HasConversion<string>().HasMaxLength(20);

        b.HasOne(r => r.Requester).WithMany(u => u.Requests).HasForeignKey(r => r.RequesterId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(r => r.DecidedBy).WithMany().HasForeignKey(r => r.DecidedById).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(r => r.Building).WithMany().HasForeignKey(r => r.BuildingId).OnDelete(DeleteBehavior.Restrict);

        // Supports "My Requests" and the admin list filtered by status.
        b.HasIndex(r => r.RequesterId);
        b.HasIndex(r => new { r.Status, r.CreatedAtUtc });
    }
}
