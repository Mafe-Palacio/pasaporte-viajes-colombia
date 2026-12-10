using ColombiaTravel.Api.Data;
using ColombiaTravel.Api.Dtos;
using ColombiaTravel.Api.Models;
using ColombiaTravel.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ColombiaTravel.Api.Controllers;

[Route("api/trips")]
[Authorize]
public class TripsController : ApiControllerBase
{
    private const long MaxPhotoBytes = 5 * 1024 * 1024; // 5 MB según RNF-05

    private readonly AppDbContext _db;
    private readonly IPhotoStorage _photos;
    private readonly IPassportMilestoneService _milestones;

    public TripsController(AppDbContext db, IPhotoStorage photos, IPassportMilestoneService milestones)
    {
        _db = db;
        _photos = photos;
        _milestones = milestones;
    }

    // Todas las consultas parten de aquí: así es imposible leer viajes de otro usuario.
    private IQueryable<TripEntry> MyTrips() => _db.TripEntries.Where(t => t.UserId == CurrentUserId);

    private async Task<TripDto?> GetDtoAsync(Guid id, CancellationToken ct) =>
        Sign(await MyTrips().AsNoTracking().Where(t => t.Id == id).Select(TripDto.FromEntity).FirstOrDefaultAsync(ct));

    // En la BD guardamos la "llave" de la foto; aquí la convertimos en una URL abrible (firmada si es Neon).
    private TripDto? Sign(TripDto? trip)
    {
        if (trip is null) return null;
        trip.Photos = trip.Photos.Select(p => p with { Url = _photos.GetUrl(p.Url) }).ToList();
        return trip;
    }

    /// <summary>
    /// Lista las visitas del usuario. Admite paginación opcional (?page=1&amp;pageSize=50) y siempre
    /// entrega metadatos en cabeceras X-Total-Count, X-Page, X-Page-Size y X-Total-Pages (P-09).
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<List<TripDto>>> GetAll(
        [FromQuery] int? page,
        [FromQuery] int? pageSize,
        CancellationToken ct)
    {
        var baseQuery = MyTrips().AsNoTracking().OrderByDescending(t => t.TripDate).ThenByDescending(t => t.CreatedAt);
        var totalCount = await baseQuery.CountAsync(ct);

        IQueryable<TripEntry> query = baseQuery;
        int currentPage = 1;
        int effectivePageSize = Math.Max(1, totalCount);
        int totalPages = totalCount > 0 ? 1 : 0;

        if (page.HasValue || pageSize.HasValue)
        {
            currentPage = Math.Max(1, page ?? 1);
            effectivePageSize = Math.Clamp(pageSize ?? 50, 1, 200);
            totalPages = totalCount > 0 ? (int)Math.Ceiling(totalCount / (double)effectivePageSize) : 0;
            query = baseQuery.Skip((currentPage - 1) * effectivePageSize).Take(effectivePageSize);
        }

        Response.Headers["X-Total-Count"] = totalCount.ToString();
        Response.Headers["X-Page"] = currentPage.ToString();
        Response.Headers["X-Page-Size"] = effectivePageSize.ToString();
        Response.Headers["X-Total-Pages"] = totalPages.ToString();

        var items = (await query.Select(TripDto.FromEntity).ToListAsync(ct))
            .Select(t => Sign(t)!)
            .ToList();
        return items;
    }

    /// <summary>Lista paginada de visitas con cuerpo estructurado PagedResult&lt;TripDto&gt; (P-09).</summary>
    [HttpGet("paged")]
    [ProducesResponseType(typeof(PagedResult<TripDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<TripDto>>> GetPaged(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 50,
        CancellationToken ct = default)
    {
        var currentPage = Math.Max(1, page);
        var effectivePageSize = Math.Clamp(pageSize, 1, 200);

        var baseQuery = MyTrips().AsNoTracking().OrderByDescending(t => t.TripDate).ThenByDescending(t => t.CreatedAt);
        var totalCount = await baseQuery.CountAsync(ct);
        var totalPages = totalCount > 0 ? (int)Math.Ceiling(totalCount / (double)effectivePageSize) : 0;

        var items = (await baseQuery
                .Skip((currentPage - 1) * effectivePageSize)
                .Take(effectivePageSize)
                .Select(TripDto.FromEntity)
                .ToListAsync(ct))
            .Select(t => Sign(t)!)
            .ToList();

        return Ok(new PagedResult<TripDto>(items, currentPage, effectivePageSize, totalCount, totalPages));
    }

    /// <summary>Catálogo activo de etiquetas de viaje sembrado en BD (P-12).</summary>
    [HttpGet("tags")]
    [ProducesResponseType(typeof(List<TravelTagDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<TravelTagDto>>> GetTags(CancellationToken ct)
        => await _db.TravelTags
            .AsNoTracking()
            .Where(t => t.IsActive)
            .OrderBy(t => t.DisplayOrder)
            .ThenBy(t => t.Id)
            .Select(t => new TravelTagDto(t.Id, t.Code, t.Name, t.Icon))
            .ToListAsync(ct);

    /// <summary>Nombres únicos de compañeros de viaje usados previamente por el usuario (P-12).</summary>
    [HttpGet("companions")]
    [ProducesResponseType(typeof(List<string>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<string>>> GetCompanions(CancellationToken ct)
    {
        var lists = await MyTrips()
            .AsNoTracking()
            .Where(t => t.Companions.Count > 0)
            .Select(t => t.Companions)
            .ToListAsync(ct);

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var unique = new List<string>();
        foreach (var list in lists)
        {
            foreach (var raw in list)
            {
                var cleaned = raw?.Trim();
                if (!string.IsNullOrWhiteSpace(cleaned) && seen.Add(cleaned))
                    unique.Add(cleaned);
            }
        }

        unique.Sort(StringComparer.CurrentCultureIgnoreCase);
        return unique;
    }

    [HttpGet("municipality/{municipalityId}")]
    public async Task<ActionResult<List<TripDto>>> GetByMunicipality(string municipalityId, CancellationToken ct) =>
        (await MyTrips().AsNoTracking().Where(t => t.MunicipalityId == municipalityId)
            .OrderBy(t => t.TripDate).Select(TripDto.FromEntity).ToListAsync(ct)).Select(t => Sign(t)!).ToList();

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<TripDto>> GetById(Guid id, CancellationToken ct)
    {
        var dto = await GetDtoAsync(id, ct);
        return dto is null ? NotFound() : dto;
    }

    [HttpPost]
    public async Task<ActionResult<TripDto>> Create(TripWriteRequest req, CancellationToken ct)
    {
        if (req.EndDate.HasValue && req.EndDate.Value < req.TripDate!.Value)
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Fechas inválidas",
                detail: "La fecha de fin no puede ser anterior a la fecha de inicio del viaje.");

        var travelersCount = req.TravelersCount ?? 1;
        if (travelersCount < 1 || travelersCount > 99)
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Cantidad de personas inválida",
                detail: "La cantidad de personas que viajaron debe estar entre 1 y 99.");

        if (!await _db.Municipalities.AnyAsync(m => m.Id == req.MunicipalityId, ct))
            return BadRequest(new { message = "El municipio no existe." });

        var userId = CurrentUserId;

        // Si el front reintenta una creación que ya se guardó, no duplicamos: actualizamos el mismo viaje.
        if (req.Id is { } clientId)
        {
            var existing = await _db.TripEntries
                .Include(t => t.TripTags)
                .FirstOrDefaultAsync(t => t.Id == clientId, ct);
            if (existing is not null)
            {
                if (existing.UserId != userId) return Conflict(new { message = "Ese Id ya está en uso." });
                existing.MunicipalityId = req.MunicipalityId;
                Apply(existing, req);
                await SyncTripTagsAsync(existing, req.TagIds, ct);
                existing.UpdatedAt = DateTime.UtcNow;
                await _db.SaveChangesAsync(ct);
                var existingDto = await GetDtoAsync(clientId, ct);
                return existingDto is null ? NotFound() : existingDto;
            }
        }

        var now = DateTime.UtcNow;
        var trip = new TripEntry
        {
            UserId = userId,
            MunicipalityId = req.MunicipalityId,
            CreatedAt = now,
            UpdatedAt = now
        };
        if (req.Id is { } newId) trip.Id = newId;
        Apply(trip, req);
        await SyncTripTagsAsync(trip, req.TagIds, ct);

        if (string.IsNullOrWhiteSpace(trip.Label))
        {
            var count = await MyTrips().CountAsync(t => t.MunicipalityId == req.MunicipalityId, ct);
            trip.Label = $"Visita {count + 1}";
        }

        _db.TripEntries.Add(trip);
        await _db.SaveChangesAsync(ct);
        await _milestones.EvaluateAndSyncAsync(userId, ct);

        return CreatedAtAction(nameof(GetById), new { id = trip.Id }, await GetDtoAsync(trip.Id, ct));
    }

    /// <summary>Actualiza los datos del viaje (no toca gastos ni fotos; tienen sus propios endpoints).</summary>
    [HttpPut("{id:guid}")]
    public async Task<ActionResult<TripDto>> Update(Guid id, TripWriteRequest req, CancellationToken ct)
    {
        if (req.EndDate.HasValue && req.EndDate.Value < req.TripDate!.Value)
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Fechas inválidas",
                detail: "La fecha de fin no puede ser anterior a la fecha de inicio del viaje.");

        var travelersCount = req.TravelersCount ?? 1;
        if (travelersCount < 1 || travelersCount > 99)
            return Problem(
                statusCode: StatusCodes.Status400BadRequest,
                title: "Cantidad de personas inválida",
                detail: "La cantidad de personas que viajaron debe estar entre 1 y 99.");

        var trip = await MyTrips()
            .Include(t => t.TripTags)
            .FirstOrDefaultAsync(t => t.Id == id, ct);
        if (trip is null) return NotFound();

        if (req.MunicipalityId != trip.MunicipalityId &&
            !await _db.Municipalities.AnyAsync(m => m.Id == req.MunicipalityId, ct))
            return BadRequest(new { message = "El municipio no existe." });

        trip.MunicipalityId = req.MunicipalityId;
        Apply(trip, req);
        await SyncTripTagsAsync(trip, req.TagIds, ct);
        trip.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(ct);

        var dto = await GetDtoAsync(id, ct);
        return dto is null ? NotFound() : dto;
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        var trip = await MyTrips().Include(t => t.Photos).FirstOrDefaultAsync(t => t.Id == id, ct);
        if (trip is null) return NotFound();

        var urls = trip.Photos.Select(p => p.Url).ToList();
        _db.TripEntries.Remove(trip); // gastos y fotos se borran en cascada
        await _db.SaveChangesAsync(ct);
        await _milestones.EvaluateAndSyncAsync(CurrentUserId, ct);

        foreach (var key in urls) await _photos.DeleteAsync(key, ct);
        return NoContent();
    }

    // ───────── Gastos ─────────

    [HttpPost("{id:guid}/expenses")]
    public async Task<ActionResult<ExpenseDto>> AddExpense(Guid id, ExpenseWriteRequest req, CancellationToken ct)
    {
        var trip = await MyTrips().Where(t => t.Id == id).Select(t => new { t.TripDate }).FirstOrDefaultAsync(ct);
        if (trip is null) return NotFound();

        // Reintento de una creación que ya se guardó: actualizamos en vez de duplicar.
        if (req.Id is { } clientId)
        {
            var existing = await _db.Expenses.FirstOrDefaultAsync(e => e.Id == clientId, ct);
            if (existing is not null)
            {
                if (existing.TripEntryId != id) return Conflict(new { message = "Ese Id ya está en uso." });
                ApplyExpense(existing, req, trip.TripDate);
                await _db.SaveChangesAsync(ct);
                return Ok(ToDto(existing));
            }
        }

        var expense = new ExpenseLog { TripEntryId = id };
        if (req.Id is { } newId) expense.Id = newId;
        ApplyExpense(expense, req, trip.TripDate);
        _db.Expenses.Add(expense);
        await _db.SaveChangesAsync(ct);

        return Ok(ToDto(expense));
    }

    [HttpPut("{id:guid}/expenses/{expenseId:guid}")]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ExpenseDto>> UpdateExpense(
        Guid id, Guid expenseId, ExpenseWriteRequest req, CancellationToken ct)
    {
        var expense = await _db.Expenses
            .Include(e => e.TripEntry)
            .FirstOrDefaultAsync(e => e.Id == expenseId && e.TripEntryId == id && e.TripEntry.UserId == CurrentUserId, ct);
        if (expense is null) return NotFound();

        ApplyExpense(expense, req, expense.TripEntry.TripDate);
        await _db.SaveChangesAsync(ct);
        return Ok(ToDto(expense));
    }

    private static void ApplyExpense(ExpenseLog expense, ExpenseWriteRequest req, DateOnly fallbackDate)
    {
        expense.Category = req.Category.Trim();
        expense.AmountCop = req.AmountCop;
        expense.Date = req.Date ?? fallbackDate;
        expense.Notes = req.Notes;
    }

    private static ExpenseDto ToDto(ExpenseLog e) =>
        new(e.Id, e.TripEntryId, e.Category, e.AmountCop, e.Date, e.Notes);

    [HttpDelete("{id:guid}/expenses/{expenseId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteExpense(Guid id, Guid expenseId, CancellationToken ct)
    {
        var expense = await _db.Expenses
            .FirstOrDefaultAsync(e => e.Id == expenseId && e.TripEntryId == id && e.TripEntry.UserId == CurrentUserId, ct);
        if (expense is null) return NotFound();

        _db.Expenses.Remove(expense);
        await _db.SaveChangesAsync(ct);
        return NoContent();
    }

    // ───────── Fotos ─────────

    [HttpPost("{id:guid}/photos")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MaxPhotoBytes + 512 * 1024)]
    [ProducesResponseType(typeof(PhotoDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status413PayloadTooLarge)]
    public async Task<ActionResult<PhotoDto>> UploadPhoto(Guid id, [FromForm] PhotoUploadRequest req, CancellationToken ct)
    {
        if (!await MyTrips().AnyAsync(t => t.Id == id, ct)) return NotFound();

        var file = req.File;
        if (file.Length == 0) return BadRequest(new { message = "Archivo vacío." });
        if (file.Length > MaxPhotoBytes)
            return StatusCode(StatusCodes.Status413PayloadTooLarge, new { message = "La foto supera el límite permitido de 5 MB." });
        if (!LocalPhotoStorage.IsAllowed(file))
            return BadRequest(new { message = "Solo se permiten imágenes .jpg, .png o .webp." });

        var url = await _photos.SaveAsync(CurrentUserId, file, ct);
        var title = string.IsNullOrWhiteSpace(req.Title) ? null : req.Title.Trim();
        var caption = string.IsNullOrWhiteSpace(req.Caption) ? null : req.Caption.Trim();
        var photo = new TripPhoto
        {
            TripEntryId = id,
            Url = url,
            Title = title,
            Caption = caption
        };
        _db.TripPhotos.Add(photo);
        await _db.SaveChangesAsync(ct);

        return Ok(new PhotoDto(photo.Id, id, _photos.GetUrl(photo.Url), photo.Title, photo.Caption, photo.UploadedAt));
    }

    /// <summary>
    /// Sirve el contenido binario de una foto propia del usuario autenticado (respaldo seguro CORS para Canvas 2D y PDF).
    /// </summary>
    [HttpGet("{tripId:guid}/photos/{photoId:guid}/content")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetPhotoContent(Guid tripId, Guid photoId, CancellationToken ct)
    {
        var photo = await _db.TripPhotos
            .AsNoTracking()
            .FirstOrDefaultAsync(
                p => p.Id == photoId && p.TripEntryId == tripId && p.TripEntry.UserId == CurrentUserId,
                ct);
        if (photo is null) return NotFound();

        var opened = await _photos.OpenReadAsync(photo.Url, ct);
        if (opened is null) return NotFound();

        Response.Headers.CacheControl = "private, max-age=3600";
        return File(opened.Value.Content, opened.Value.ContentType);
    }

    [HttpPut("{id:guid}/photos/{photoId:guid}")]
    [ProducesResponseType(typeof(PhotoDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PhotoDto>> UpdatePhoto(
        Guid id, Guid photoId, PhotoUpdateRequest req, CancellationToken ct)
    {
        var photo = await _db.TripPhotos
            .FirstOrDefaultAsync(p => p.Id == photoId && p.TripEntryId == id && p.TripEntry.UserId == CurrentUserId, ct);
        if (photo is null) return NotFound();

        photo.Title = string.IsNullOrWhiteSpace(req.Title) ? null : req.Title.Trim();
        photo.Caption = string.IsNullOrWhiteSpace(req.Caption) ? null : req.Caption.Trim();
        await _db.SaveChangesAsync(ct);

        return Ok(new PhotoDto(photo.Id, id, _photos.GetUrl(photo.Url), photo.Title, photo.Caption, photo.UploadedAt));
    }

    [HttpDelete("{id:guid}/photos/{photoId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeletePhoto(Guid id, Guid photoId, CancellationToken ct)
    {
        var photo = await _db.TripPhotos
            .FirstOrDefaultAsync(p => p.Id == photoId && p.TripEntryId == id && p.TripEntry.UserId == CurrentUserId, ct);
        if (photo is null) return NotFound();

        _db.TripPhotos.Remove(photo);
        await _db.SaveChangesAsync(ct);
        await _photos.DeleteAsync(photo.Url, ct);
        return NoContent();
    }

    private static void Apply(TripEntry trip, TripWriteRequest req)
    {
        trip.TripDate = req.TripDate!.Value;
        trip.EndDate = req.EndDate;
        trip.Label = req.Label?.Trim() ?? trip.Label;
        trip.Rating = req.Rating;
        trip.TravelersCount = req.TravelersCount ?? 1;
        trip.Accommodation = string.IsNullOrWhiteSpace(req.Accommodation) ? null : req.Accommodation.Trim();
        trip.Summary = req.Summary;
        trip.FoodReview = req.FoodReview;
        trip.FavoriteDish = req.FavoriteDish;
        trip.DoNotForgetNotes = req.DoNotForgetNotes;
        trip.TransportMode = req.TransportMode;
        trip.RoadCondition = req.RoadCondition;
        trip.TransportNotes = req.TransportNotes;
        trip.TollCount = req.TollCount;
        trip.ClimateFeeling = req.ClimateFeeling;
        trip.ClimateNotes = req.ClimateNotes;
        trip.WeatherAvgTempC = req.WeatherAvgTempC;
        trip.WeatherCondition = string.IsNullOrWhiteSpace(req.WeatherCondition) ? null : req.WeatherCondition.Trim();
        if (req.Companions is not null)
            trip.Companions = SanitizeCompanions(req.Companions);
    }

    private static List<string> SanitizeCompanions(IEnumerable<string> raw)
    {
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var result = new List<string>();
        foreach (var item in raw)
        {
            var cleaned = (item ?? string.Empty).Trim();
            if (cleaned.Length == 0) continue;
            if (cleaned.Length > 60) cleaned = cleaned[..60];
            if (seen.Add(cleaned))
            {
                result.Add(cleaned);
                if (result.Count >= 20) break;
            }
        }
        return result;
    }

    private async Task SyncTripTagsAsync(TripEntry trip, List<int>? tagIds, CancellationToken ct)
    {
        if (tagIds is null) return;

        var requestedIds = tagIds.Distinct().ToList();
        var validIds = requestedIds.Count == 0
            ? new HashSet<int>()
            : (await _db.TravelTags
                .AsNoTracking()
                .Where(t => t.IsActive && requestedIds.Contains(t.Id))
                .Select(t => t.Id)
                .ToListAsync(ct)).ToHashSet();

        var toRemove = trip.TripTags.Where(tt => !validIds.Contains(tt.TravelTagId)).ToList();
        foreach (var rem in toRemove) trip.TripTags.Remove(rem);

        var currentIds = trip.TripTags.Select(tt => tt.TravelTagId).ToHashSet();
        foreach (var id in validIds)
        {
            if (!currentIds.Contains(id))
            {
                trip.TripTags.Add(new TripEntryTag
                {
                    TripEntryId = trip.Id,
                    TravelTagId = id
                });
            }
        }
    }
}
