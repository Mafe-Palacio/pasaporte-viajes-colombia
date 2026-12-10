using System.ComponentModel.DataAnnotations;
using System.Linq.Expressions;
using ColombiaTravel.Api.Models;

namespace ColombiaTravel.Api.Dtos;

// ───────────── Auth ─────────────

public class RegisterRequest
{
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [Required, EmailAddress, MaxLength(150)] public string Email { get; set; } = string.Empty;
    [Required, MinLength(8, ErrorMessage = "La contraseña debe tener al menos 8 caracteres."), MaxLength(100)]
    public string Password { get; set; } = string.Empty;
}

public class LoginRequest
{
    [Required, EmailAddress] public string Email { get; set; } = string.Empty;
    [Required] public string Password { get; set; } = string.Empty;
}

public class RefreshRequest
{
    [Required] public string RefreshToken { get; set; } = string.Empty;
}

public record UserDto(Guid Id, string Name, string Email, string? HomeMunicipalityId);

public record AuthResponse(string Token, string RefreshToken, DateTime ExpiresAtUtc, UserDto User);

// ───────────── Geo ─────────────

public record DepartmentDto
{
    public string Id { get; init; } = string.Empty;
    public string Code { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public string Capital { get; init; } = string.Empty;
    public double Latitude { get; init; }
    public double Longitude { get; init; }
    public string? Description { get; init; }
    public int TotalMunicipalities { get; init; }
    public int VisitedMunicipalities { get; init; }
    public int RemainingMunicipalities { get; init; }
    public bool IsVisited { get; init; }
    public int ProgressPercentage { get; init; }
}

public record MunicipalityDto(
    string Id, string Name, string DepartmentId, string DepartmentName,
    double Latitude, double Longitude, bool IsVisited, bool IsHome, int TripsCount,
    string? ThermalFloor);

// ───────────── Trips ─────────────

public class TripWriteRequest
{
    /// <summary>Opcional: el front genera el Id (GUID) para poder reintentar sin duplicar.</summary>
    public Guid? Id { get; set; }
    [Required, MaxLength(5)] public string MunicipalityId { get; set; } = string.Empty;
    [Required] public DateOnly? TripDate { get; set; }
    public DateOnly? EndDate { get; set; }
    [MaxLength(100)] public string? Label { get; set; }
    [Range(1, 5)] public int Rating { get; set; } = 5;
    public int? TravelersCount { get; set; }
    [MaxLength(150)] public string? Accommodation { get; set; }
    public string? Summary { get; set; }
    public string? FoodReview { get; set; }
    public string? FavoriteDish { get; set; }
    public string? DoNotForgetNotes { get; set; }
    public string? TransportMode { get; set; }
    public string? RoadCondition { get; set; }
    public string? TransportNotes { get; set; }
    [Range(0, 100)] public int TollCount { get; set; }

    [MaxLength(20)] public string? ClimateFeeling { get; set; }
    [MaxLength(1000)] public string? ClimateNotes { get; set; }
    [Range(-99.9, 99.9)] public decimal? WeatherAvgTempC { get; set; }
    [MaxLength(50)] public string? WeatherCondition { get; set; }
    public List<int>? TagIds { get; set; }
    public List<string>? Companions { get; set; }
}

public class ExpenseWriteRequest
{
    /// <summary>Opcional: Id generado por el front (GUID).</summary>
    public Guid? Id { get; set; }
    [Required, MaxLength(50)] public string Category { get; set; } = "Comida";
    [Range(0.01, 1_000_000_000, ErrorMessage = "El monto del gasto debe ser mayor a 0.")]
    public decimal AmountCop { get; set; }
    public DateOnly? Date { get; set; }
    [MaxLength(500)] public string? Notes { get; set; }
}

public class PhotoUploadRequest
{
    [Required] public IFormFile File { get; set; } = null!;
    [MaxLength(120)] public string? Title { get; set; }
    [MaxLength(255)] public string? Caption { get; set; }
}

public class PhotoUpdateRequest
{
    [MaxLength(120)] public string? Title { get; set; }
    [MaxLength(255)] public string? Caption { get; set; }
}

public record ExpenseDto(Guid Id, Guid TripEntryId, string Category, decimal AmountCop, DateOnly Date, string? Notes);

public record PhotoDto(Guid Id, Guid TripEntryId, string Url, string? Title, string? Caption, DateTime UploadedAt);

public record TravelTagDto(int Id, string Code, string Name, string Icon);

public class TripDto
{
    public Guid Id { get; set; }
    public string MunicipalityId { get; set; } = string.Empty;
    public string MunicipalityName { get; set; } = string.Empty;
    public string DepartmentId { get; set; } = string.Empty;
    public string DepartmentName { get; set; } = string.Empty;
    public DateOnly TripDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public string Label { get; set; } = string.Empty;
    public int Rating { get; set; }
    public int TravelersCount { get; set; } = 1;
    public string? Accommodation { get; set; }
    public string? Summary { get; set; }
    public string? FoodReview { get; set; }
    public string? FavoriteDish { get; set; }
    public string? DoNotForgetNotes { get; set; }
    public string? TransportMode { get; set; }
    public string? RoadCondition { get; set; }
    public string? TransportNotes { get; set; }
    public int TollCount { get; set; }

    public string? ClimateFeeling { get; set; }
    public string? ClimateNotes { get; set; }
    public decimal? WeatherAvgTempC { get; set; }
    public string? WeatherCondition { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<string> Companions { get; set; } = new();
    public List<TravelTagDto> Tags { get; set; } = new();
    public decimal TotalSpentCop { get; set; }
    public List<ExpenseDto> Expenses { get; set; } = new();
    public List<PhotoDto> Photos { get; set; } = new();

    /// <summary>Proyección que EF Core traduce a SQL (sin ciclos entre entidades).</summary>
    public static readonly Expression<Func<TripEntry, TripDto>> FromEntity = t => new TripDto
    {
        Id = t.Id,
        MunicipalityId = t.MunicipalityId,
        MunicipalityName = t.Municipality.Name,
        DepartmentId = t.Municipality.DepartmentId,
        DepartmentName = t.Municipality.Department.Name,
        TripDate = t.TripDate,
        EndDate = t.EndDate,
        Label = t.Label,
        Rating = t.Rating,
        TravelersCount = t.TravelersCount,
        Accommodation = t.Accommodation,
        Summary = t.Summary,
        FoodReview = t.FoodReview,
        FavoriteDish = t.FavoriteDish,
        DoNotForgetNotes = t.DoNotForgetNotes,
        TransportMode = t.TransportMode,
        RoadCondition = t.RoadCondition,
        TransportNotes = t.TransportNotes,
        TollCount = t.TollCount,
        ClimateFeeling = t.ClimateFeeling,
        ClimateNotes = t.ClimateNotes,
        WeatherAvgTempC = t.WeatherAvgTempC,
        WeatherCondition = t.WeatherCondition,
        UpdatedAt = t.UpdatedAt,
        Companions = t.Companions,
        Tags = t.TripTags
            .OrderBy(tt => tt.TravelTag.DisplayOrder)
            .Select(tt => new TravelTagDto(tt.TravelTag.Id, tt.TravelTag.Code, tt.TravelTag.Name, tt.TravelTag.Icon))
            .ToList(),
        TotalSpentCop = t.Expenses.Sum(e => (decimal?)e.AmountCop) ?? 0m,
        Expenses = t.Expenses
            .OrderBy(e => e.Date)
            .Select(e => new ExpenseDto(e.Id, e.TripEntryId, e.Category, e.AmountCop, e.Date, e.Notes))
            .ToList(),
        Photos = t.Photos
            .OrderByDescending(p => p.UploadedAt)
            .Select(p => new PhotoDto(p.Id, p.TripEntryId, p.Url, p.Title, p.Caption, p.UploadedAt))
            .ToList()
    };
}

// ───────────── Reports ─────────────

public record CategorySpendDto(string Category, decimal TotalCop);
public record DepartmentSpendDto(string DepartmentId, string DepartmentName, decimal TotalCop, int Trips);

public record ReportSummaryDto(
    decimal TotalSpentCop,
    int TotalTrips,
    int MunicipalitiesVisited,
    int MunicipalitiesTotal,
    int DepartmentsVisited,
    int DepartmentsTotal,
    List<CategorySpendDto> SpentByCategory,
    List<DepartmentSpendDto> SpentByDepartment,
    List<DepartmentDto> Departments);

// ───────────── Weather ─────────────

public record HistoricalWeatherDto(
    decimal WeatherAvgTempC,
    string WeatherCondition,
    decimal TempMaxC,
    decimal TempMinC,
    decimal PrecipitationMm,
    decimal WindMaxKmh,
    int WeatherCode,
    string Icon,
    int? ElevationM,
    string? SuggestedThermalFloor);

public record HistoricalWeatherResponse(
    string MunicipalityId,
    DateOnly Date,
    string? ThermalFloor,
    HistoricalWeatherDto? Weather);

// ───────────── Pagination ─────────────

public record PagedResult<T>(
    List<T> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages);

// ───────────── Passport Milestones & Stamps (P-04) ─────────────

public record PassportMilestoneItemDto(
    int Id,
    string Code,
    string Category,
    string Title,
    string Subtitle,
    string StampCode,
    string StampKey,
    int Current,
    int Target,
    int ProgressPercent,
    bool Unlocked,
    DateTime? UnlockedAt,
    bool IsNew);

public record DepartmentCompleteStampDto(
    string StampKey,
    string DepartmentId,
    string DepartmentCode,
    string DepartmentName,
    string StampCode,
    int TotalMunicipalities,
    DateTime UnlockedAt,
    bool IsNew);

public record PassportMilestonesResponse(
    int UnlockedCount,
    int TotalCount,
    int UnseenCount,
    List<PassportMilestoneItemDto> Milestones,
    List<DepartmentCompleteStampDto> CompletedDepartments);

public class MarkStampsSeenRequest
{
    public List<string>? StampKeys { get; set; }
}

// ───────────── Account / Mi Pasaporte (P-10 / Ley 1581) ─────────────

public record RecentPassportStampDto(
    string StampKey,
    string StampCode,
    string Title,
    string Subtitle,
    string Kind, // "milestone" | "department" | "municipality"
    DateTime UnlockedAt);

public record AccountProfileDto(
    Guid Id,
    string FullName,
    string Email,
    DateTime CreatedAt,
    string? HomeMunicipalityId,
    string? HomeMunicipalityName,
    string? HomeDepartmentName,
    int VisitedMunicipalitiesCount,
    int TotalMunicipalities,
    int VisitedDepartmentsCount,
    int TotalDepartments,
    int TotalTripsCount,
    int TotalPhotosCount,
    int UnlockedStampsCount,
    List<RecentPassportStampDto> RecentStamps);

public class UpdateAccountProfileRequest
{
    [Required, MinLength(1, ErrorMessage = "El nombre no puede estar vacío."), MaxLength(100)]
    public string FullName { get; set; } = string.Empty;
}

public class ChangePasswordRequest
{
    [Required] public string CurrentPassword { get; set; } = string.Empty;
    [Required, MinLength(8, ErrorMessage = "La nueva contraseña debe tener al menos 8 caracteres."), MaxLength(100)]
    public string NewPassword { get; set; } = string.Empty;
}

public class DeleteAccountRequest
{
    [Required] public string CurrentPassword { get; set; } = string.Empty;
    [Required] public string ConfirmationText { get; set; } = string.Empty;
}
