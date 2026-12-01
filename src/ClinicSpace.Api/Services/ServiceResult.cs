namespace ClinicSpace.Api.Services;

/// <summary>
/// Outcome of a business operation. Validation errors are keyed by input field name so the UI
/// can attach them to the right form control, without the service knowing about ModelState.
/// </summary>
public sealed class ServiceResult<T>
{
    private ServiceResult(T? value, IReadOnlyDictionary<string, string> errors)
    {
        Value = value;
        Errors = errors;
    }

    public T? Value { get; }
    public IReadOnlyDictionary<string, string> Errors { get; }
    public bool Succeeded => Errors.Count == 0;

    public static ServiceResult<T> Success(T value) => new(value, new Dictionary<string, string>());

    public static ServiceResult<T> Failure(IReadOnlyDictionary<string, string> errors) => new(default, errors);
}
