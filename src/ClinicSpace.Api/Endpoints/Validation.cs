using System.ComponentModel.DataAnnotations;
using System.Text.Json;

namespace ClinicSpace.Api.Endpoints;

/// <summary>
/// Runs DataAnnotations validation on request bodies and shapes errors as RFC 7807
/// ValidationProblem responses, keyed by camelCase field name to match the JSON the client sent.
/// </summary>
public static class Validation
{
    public static IResult? Validate<T>(T model) where T : class
    {
        var context = new ValidationContext(model);
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(model, context, results, validateAllProperties: true);

        // The framework skips IValidatableObject when any attribute fails; run it regardless so
        // cross-field errors are reported together with field errors.
        if (model is IValidatableObject validatable && results.Count > 0)
            results.AddRange(validatable.Validate(context));

        if (results.Count == 0)
            return null;

        var errors = results
            .SelectMany(r => (r.MemberNames.Any() ? r.MemberNames : [string.Empty])
                .Select(m => (Field: ToCamelCase(m), r.ErrorMessage)))
            .GroupBy(e => e.Field)
            .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage ?? "Invalid value").Distinct().ToArray());

        return Results.ValidationProblem(errors);
    }

    public static IResult FromServiceErrors(IReadOnlyDictionary<string, string> errors) =>
        Results.ValidationProblem(errors.ToDictionary(e => ToCamelCase(e.Key), e => new[] { e.Value }));

    private static string ToCamelCase(string name) => JsonNamingPolicy.CamelCase.ConvertName(name);
}
