using System.Text;
using System.Text.Json;
using ColombiaTravel.Api.Data;
using ColombiaTravel.Api.Dtos;
using ColombiaTravel.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace ColombiaTravel.Api.Controllers;

[Route("api/account")]
[Authorize]
public class AccountController : ApiControllerBase
{
    private static readonly JsonSerializerOptions ExportJsonOptions = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    private readonly AppDbContext _db;
    private readonly IPhotoStorage _photos;
    private readonly IPassportMilestoneService _milestones;
    private readonly ILogger<AccountController> _logger;

    public AccountController(
        AppDbContext db,
        IPhotoStorage photos,
        IPassportMilestoneService milestones,
        ILogger<AccountController> logger)
    {
        _db = db;
        _photos = photos;
        _milestones = milestones;
        _logger = logger;
    }

    /// <summary>
    /// Perfil completo del viajero para la vista "Mi Pasaporte": datos, hogar, contadores reales
    /// y hasta 6 sellos recientes desbloqueados.
    /// </summary>
    [HttpGet("profile")]
    [ProducesResponseType(typeof(AccountProfileDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<AccountProfileDto>> GetProfile(CancellationToken ct)
    {
        var userId = CurrentUserId;
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return Unauthorized();

        // Garantizamos que los sellos reflejen el progreso real antes de construir la hoja
        var milestoneStatus = await _milestones.EvaluateAndSyncAsync(userId, ct);

        string? homeMuniName = null;
        string? homeDeptName = null;
        if (!string.IsNullOrWhiteSpace(user.HomeMunicipalityId))
        {
            var home = await _db.Municipalities
                .AsNoTracking()
                .Where(m => m.Id == user.HomeMunicipalityId)
                .Select(m => new { m.Name, DepartmentName = m.Department.Name })
                .FirstOrDefaultAsync(ct);
            homeMuniName = home?.Name;
            homeDeptName = home?.DepartmentName;
        }

        var departments = await _db.GetDepartmentsForUserAsync(userId, user.HomeMunicipalityId, ct);
        var visitedMunicipalitiesCount = departments.Sum(d => d.VisitedMunicipalities);
        var totalMunicipalities = departments.Sum(d => d.TotalMunicipalities);
        var visitedDepartmentsCount = departments.Count(d => d.IsVisited);
        var totalDepartments = departments.Count;

        var totalTripsCount = await _db.TripEntries.CountAsync(t => t.UserId == userId, ct);
        var totalPhotosCount = await _db.TripPhotos.CountAsync(p => p.TripEntry.UserId == userId, ct);

        // Hasta 6 sellos recientes (priorizando sellos oficiales desbloqueados; si hay espacio, municipios recientes)
        var recentStamps = new List<RecentPassportStampDto>();

        var unlockedStamps = await _db.UserPassportStamps
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.UnlockedAt)
            .Select(s => new
            {
                s.StampKey,
                s.UnlockedAt,
                MilestoneTitle = s.Milestone != null ? s.Milestone.Title : null,
                MilestoneSubtitle = s.Milestone != null ? s.Milestone.Subtitle : null,
                MilestoneStampCode = s.Milestone != null ? s.Milestone.StampCode : null,
                DepartmentName = s.Department != null ? s.Department.Name : null,
                DepartmentCode = s.Department != null ? s.Department.Code : null
            })
            .Take(6)
            .ToListAsync(ct);

        foreach (var s in unlockedStamps)
        {
            if (s.DepartmentName is not null)
            {
                recentStamps.Add(new RecentPassportStampDto(
                    StampKey: s.StampKey,
                    StampCode: $"CO-{s.DepartmentCode}-100",
                    Title: $"{s.DepartmentName} 100%",
                    Subtitle: "Departamento completo",
                    Kind: "department",
                    UnlockedAt: s.UnlockedAt));
            }
            else if (s.MilestoneTitle is not null)
            {
                recentStamps.Add(new RecentPassportStampDto(
                    StampKey: s.StampKey,
                    StampCode: s.MilestoneStampCode ?? s.StampKey,
                    Title: s.MilestoneTitle,
                    Subtitle: s.MilestoneSubtitle ?? "Hito del pasaporte",
                    Kind: "milestone",
                    UnlockedAt: s.UnlockedAt));
            }
        }

        if (recentStamps.Count < 6)
        {
            var needed = 6 - recentStamps.Count;
            var recentVisits = await _db.TripEntries
                .AsNoTracking()
                .Where(t => t.UserId == userId)
                .OrderByDescending(t => t.TripDate)
                .ThenByDescending(t => t.CreatedAt)
                .Select(t => new
                {
                    t.MunicipalityId,
                    MunicipalityName = t.Municipality.Name,
                    DepartmentName = t.Municipality.Department.Name,
                    t.CreatedAt
                })
                .Take(needed * 3)
                .ToListAsync(ct);

            var seenMuni = new HashSet<string>();
            foreach (var v in recentVisits)
            {
                if (recentStamps.Count >= 6) break;
                if (!seenMuni.Add(v.MunicipalityId)) continue;
                recentStamps.Add(new RecentPassportStampDto(
                    StampKey: $"MUNI_VISIT_{v.MunicipalityId}",
                    StampCode: $"CO-{v.MunicipalityId}",
                    Title: v.MunicipalityName,
                    Subtitle: v.DepartmentName,
                    Kind: "municipality",
                    UnlockedAt: v.CreatedAt));
            }
        }

        return Ok(new AccountProfileDto(
            Id: user.Id,
            FullName: user.Name,
            Email: user.Email,
            CreatedAt: user.CreatedAt,
            HomeMunicipalityId: user.HomeMunicipalityId,
            HomeMunicipalityName: homeMuniName,
            HomeDepartmentName: homeDeptName,
            VisitedMunicipalitiesCount: visitedMunicipalitiesCount,
            TotalMunicipalities: totalMunicipalities,
            VisitedDepartmentsCount: visitedDepartmentsCount,
            TotalDepartments: totalDepartments,
            TotalTripsCount: totalTripsCount,
            TotalPhotosCount: totalPhotosCount,
            UnlockedStampsCount: milestoneStatus.UnlockedCount,
            RecentStamps: recentStamps));
    }

    /// <summary>
    /// Exporta la bitácora completa del usuario en formato JSON portable (Ley 1581).
    /// Nunca incluye PasswordHash ni RefreshTokenHash.
    /// </summary>
    [HttpGet("export")]
    [Produces("application/json")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> ExportBackup(CancellationToken ct)
    {
        var userId = CurrentUserId;
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return Unauthorized();

        var homeMunicipality = string.IsNullOrWhiteSpace(user.HomeMunicipalityId)
            ? null
            : await _db.Municipalities
                .AsNoTracking()
                .Where(m => m.Id == user.HomeMunicipalityId)
                .Select(m => new
                {
                    m.Id,
                    m.Name,
                    m.DepartmentId,
                    DepartmentName = m.Department.Name,
                    m.ThermalFloor
                })
                .FirstOrDefaultAsync(ct);

        var stamps = await _db.UserPassportStamps
            .AsNoTracking()
            .Where(s => s.UserId == userId)
            .OrderByDescending(s => s.UnlockedAt)
            .Select(s => new
            {
                s.StampKey,
                StampCode = s.Milestone != null
                    ? s.Milestone.StampCode
                    : s.Department != null
                        ? $"CO-{s.Department.Code}-100"
                        : s.StampKey,
                Title = s.Milestone != null
                    ? s.Milestone.Title
                    : s.Department != null
                        ? $"{s.Department.Name} 100%"
                        : s.StampKey,
                Category = s.Milestone != null ? s.Milestone.Category : "DepartmentComplete",
                DepartmentId = s.DepartmentId,
                DepartmentName = s.Department != null ? s.Department.Name : null,
                s.UnlockedAt,
                s.SeenAt
            })
            .ToListAsync(ct);

        var tripsRaw = await _db.TripEntries
            .AsNoTracking()
            .Where(t => t.UserId == userId)
            .OrderByDescending(t => t.TripDate)
            .ThenByDescending(t => t.CreatedAt)
            .Select(t => new
            {
                t.Id,
                t.MunicipalityId,
                MunicipalityName = t.Municipality.Name,
                DepartmentId = t.Municipality.DepartmentId,
                DepartmentName = t.Municipality.Department.Name,
                ThermalFloor = t.Municipality.ThermalFloor,
                t.TripDate,
                t.EndDate,
                t.Label,
                t.Rating,
                t.TravelersCount,
                t.Accommodation,
                t.Summary,
                t.FoodReview,
                t.FavoriteDish,
                t.DoNotForgetNotes,
                t.TransportMode,
                t.RoadCondition,
                t.TransportNotes,
                t.TollCount,
                t.ClimateFeeling,
                t.ClimateNotes,
                t.WeatherAvgTempC,
                t.WeatherCondition,
                t.CreatedAt,
                t.UpdatedAt,
                t.Companions,
                Tags = t.TripTags
                    .OrderBy(tt => tt.TravelTag.DisplayOrder)
                    .Select(tt => new { tt.TravelTag.Id, tt.TravelTag.Code, tt.TravelTag.Name, tt.TravelTag.Icon })
                    .ToList(),
                Expenses = t.Expenses
                    .OrderBy(e => e.Date)
                    .Select(e => new { e.Id, e.Category, e.AmountCop, e.Date, e.Notes })
                    .ToList(),
                Photos = t.Photos
                    .OrderByDescending(p => p.UploadedAt)
                    .Select(p => new { p.Id, p.Title, p.Caption, p.Url, p.UploadedAt })
                    .ToList()
            })
            .ToListAsync(ct);

        var trips = tripsRaw.Select(t => new
        {
            t.Id,
            t.MunicipalityId,
            t.MunicipalityName,
            t.DepartmentId,
            t.DepartmentName,
            t.ThermalFloor,
            t.TripDate,
            t.EndDate,
            t.Label,
            t.Rating,
            t.TravelersCount,
            t.Accommodation,
            t.Summary,
            t.FoodReview,
            t.FavoriteDish,
            t.DoNotForgetNotes,
            t.TransportMode,
            t.RoadCondition,
            t.TransportNotes,
            t.TollCount,
            t.ClimateFeeling,
            t.ClimateNotes,
            t.WeatherAvgTempC,
            t.WeatherCondition,
            t.CreatedAt,
            t.UpdatedAt,
            t.Companions,
            t.Tags,
            t.Expenses,
            Photos = t.Photos.Select(p => new
            {
                p.Id,
                p.Title,
                p.Caption,
                Url = _photos.GetUrl(p.Url),
                p.UploadedAt
            }).ToList()
        }).ToList();

        var backup = new
        {
            exportedAt = DateTime.UtcNow,
            schemaVersion = "1.0",
            user = new
            {
                user.Id,
                fullName = user.Name,
                user.Email,
                user.CreatedAt
            },
            homeMunicipality,
            stamps,
            trips
        };

        var json = JsonSerializer.Serialize(backup, ExportJsonOptions);
        var bytes = Encoding.UTF8.GetBytes(json);
        var fileName = $"pasaporte-viajes-backup-{DateTime.UtcNow:yyyy-MM-dd}.json";

        return File(bytes, "application/json; charset=utf-8", fileName);
    }

    /// <summary>
    /// Actualiza el nombre visible del viajero en la cuenta (sincronizado con Explorador y Mi Pasaporte).
    /// </summary>
    [HttpPut("profile")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<UserDto>> UpdateProfile([FromBody] UpdateAccountProfileRequest request, CancellationToken ct)
    {
        var cleaned = (request.FullName ?? string.Empty).Trim();
        if (cleaned.Length < 1 || cleaned.Length > 100)
        {
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Nombre inválido",
                detail: "El nombre debe tener entre 1 y 100 caracteres.");
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == CurrentUserId, ct);
        if (user is null) return Unauthorized();

        user.Name = cleaned;
        await _db.SaveChangesAsync(ct);

        return Ok(new UserDto(user.Id, user.Name, user.Email, user.HomeMunicipalityId));
    }

    /// <summary>
    /// Cambia la contraseña validando la contraseña actual con BCrypt y revoca los refresh tokens activos.
    /// </summary>
    [HttpPost("change-password")]
    [EnableRateLimiting("auth-strict")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken ct)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == CurrentUserId, ct);
        if (user is null) return Unauthorized();

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
        {
            return Problem(
                statusCode: StatusCodes.Status401Unauthorized,
                title: "Contraseña incorrecta",
                detail: "La contraseña actual no coincide con nuestros registros.");
        }

        if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length < 8)
        {
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Contraseña demasiado corta",
                detail: "La nueva contraseña debe tener al menos 8 caracteres.");
        }

        if (BCrypt.Net.BCrypt.Verify(request.NewPassword, user.PasswordHash))
        {
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Contraseña sin cambios",
                detail: "La nueva contraseña debe ser diferente a la contraseña actual.");
        }

        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        user.RefreshTokenHash = null;
        user.RefreshTokenExpiryTime = null;
        await _db.SaveChangesAsync(ct);

        _logger.LogInformation("Usuario {UserId} actualizó su contraseña y revocó sesiones anteriores.", user.Id);
        return NoContent();
    }

    /// <summary>
    /// Eliminación definitiva e irreversible de la cuenta y todos sus datos (Ley 1581):
    /// 1) Verifica contraseña actual y palabra de confirmación "ELIMINAR".
    /// 2) Elimina primero las fotografías del usuario en AWS S3 / almacenamiento.
    /// 3) Elimina en transacción PostgreSQL fotos, gastos, visitas, sellos y el registro de usuario.
    /// </summary>
    [HttpDelete]
    [EnableRateLimiting("auth-strict")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> DeleteAccount([FromBody] DeleteAccountRequest request, CancellationToken ct)
    {
        if (!string.Equals(request.ConfirmationText?.Trim(), "ELIMINAR", StringComparison.Ordinal))
        {
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Confirmación requerida",
                detail: "Debes escribir exactamente la palabra ELIMINAR para confirmar la supresión definitiva de tu cuenta.");
        }

        var userId = CurrentUserId;
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (user is null) return Unauthorized();

        if (!BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
        {
            return Problem(
                statusCode: StatusCodes.Status401Unauthorized,
                title: "Contraseña incorrecta",
                detail: "La contraseña actual es incorrecta. No se eliminó la cuenta.");
        }

        // 1) Obtener llaves de fotos del usuario y eliminarlas primero del almacenamiento externo (S3 / local)
        var photoKeys = await _db.TripPhotos
            .AsNoTracking()
            .Where(p => p.TripEntry.UserId == userId)
            .Select(p => p.Url)
            .ToListAsync(ct);

        foreach (var key in photoKeys)
        {
            try
            {
                await _photos.DeleteAsync(key, ct);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "No se pudo eliminar la foto {PhotoKey} de S3 durante el borrado de cuenta {UserId}; se continúa.", key, userId);
            }
        }

        // 2) Eliminar en transacción todos los registros en PostgreSQL en orden seguro
        // (compatible con Npgsql EnableRetryOnFailure mediante ExecutionStrategy).
        var strategy = _db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync(ct);

            var userTrips = await _db.TripEntries
                .Where(t => t.UserId == userId)
                .Include(t => t.Photos)
                .Include(t => t.Expenses)
                .ToListAsync(ct);

            var photosToDelete = userTrips.SelectMany(t => t.Photos).ToList();
            var expensesToDelete = userTrips.SelectMany(t => t.Expenses).ToList();
            var stampsToDelete = await _db.UserPassportStamps
                .Where(s => s.UserId == userId)
                .ToListAsync(ct);

            if (photosToDelete.Count > 0) _db.TripPhotos.RemoveRange(photosToDelete);
            if (expensesToDelete.Count > 0) _db.Expenses.RemoveRange(expensesToDelete);
            if (userTrips.Count > 0) _db.TripEntries.RemoveRange(userTrips);
            if (stampsToDelete.Count > 0) _db.UserPassportStamps.RemoveRange(stampsToDelete);

            var trackedUser = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId, ct);
            if (trackedUser is not null)
            {
                trackedUser.HomeMunicipalityId = null;
                trackedUser.RefreshTokenHash = null;
                trackedUser.RefreshTokenExpiryTime = null;
                _db.Users.Remove(trackedUser);
            }

            await _db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });

        _logger.LogInformation("Cuenta {UserId} y todos sus registros/fotos fueron eliminados definitivamente (Ley 1581).", userId);
        return NoContent();
    }
}
