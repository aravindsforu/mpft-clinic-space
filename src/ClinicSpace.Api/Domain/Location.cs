namespace ClinicSpace.Api.Domain;

public class Region
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public ICollection<Site> Sites { get; set; } = new List<Site>();
}

public class Site
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public int RegionId { get; set; }
    public Region Region { get; set; } = null!;
    public ICollection<Building> Buildings { get; set; } = new List<Building>();
}

public class Building
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public int SiteId { get; set; }
    public Site Site { get; set; } = null!;
}
