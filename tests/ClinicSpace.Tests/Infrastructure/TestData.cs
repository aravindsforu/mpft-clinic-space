using System.Text.Json;
using System.Text.Json.Serialization;

namespace ClinicSpace.Tests.Infrastructure;

public static class TestJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };
}

public static class Users
{
    public const string Admin = "pat.jones@example.nhs.uk";
    public const string AdminPassword = "AdminPass!23";
    public const string Requester = "riley.green@example.nhs.uk";
    public const string OtherRequester = "alex.evans@example.nhs.uk";
    public const string RequesterPassword = "Password123!";
}

public static class Requests
{
    /// <summary>
    /// A valid request body. Location ids follow the seed order: region 1 = Staffordshire,
    /// site 1 = Stafford Community Health Hub, building 1 = Alder House.
    /// </summary>
    public static Dictionary<string, object?> Valid(int regionId = 1, int siteId = 1, int buildingId = 1) => new()
    {
        ["costCode"] = "MPFT-4410",
        ["budgetHolderName"] = "Dr Ann Lee",
        ["budgetHolderEmail"] = "ann.lee@example.nhs.uk",
        ["regionId"] = regionId,
        ["siteId"] = siteId,
        ["buildingId"] = buildingId,
        ["startLocal"] = "2030-03-04T09:00",
        ["endLocal"] = "2030-03-04T12:30",
        ["sinkRequired"] = true,
        ["clinicalCouchRequired"] = false,
        ["additionalRequirements"] = "Wheelchair access",
        ["termsAccepted"] = true,
    };
}
