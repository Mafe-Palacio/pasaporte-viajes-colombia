using ColombiaTravel.Api.Data;
using ColombiaTravel.Api.Dtos;
using ColombiaTravel.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ColombiaTravel.Api.Controllers;

[Route("api/weather")]
[Authorize]
public class WeatherController : ApiControllerBase
{
    private readonly AppDbContext _db;
    private readonly IWeatherService _weather;

    public WeatherController(AppDbContext db, IWeatherService weather)
    {
        _db = db;
        _weather = weather;
    }

    /// <summary>
    /// Consulta el clima histórico en Open-Meteo para un municipio y fecha (timeout de 3 s).
    /// Si Open-Meteo no responde o la fecha es futura, retorna 200 OK con weather = null para no bloquear la bitácora.
    /// </summary>
    [HttpGet("historical")]
    [ProducesResponseType(typeof(HistoricalWeatherResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<HistoricalWeatherResponse>> GetHistorical(
        [FromQuery] string? municipalityId,
        [FromQuery] DateOnly? date,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(municipalityId))
            return BadRequest(new { message = "Debes indicar el código DIVIPOLA del municipio (municipalityId)." });

        if (!date.HasValue)
            return BadRequest(new { message = "Debes indicar una fecha válida en formato yyyy-MM-dd." });

        var id = municipalityId.Trim();
        var municipality = await _db.Municipalities
            .AsNoTracking()
            .Where(m => m.Id == id)
            .Select(m => new { m.Id, m.Latitude, m.Longitude, m.ThermalFloor })
            .FirstOrDefaultAsync(ct);

        if (municipality is null)
            return NotFound(new { message = "Municipio no encontrado." });

        var weather = await _weather.GetHistoricalAsync(
            municipality.Id,
            municipality.Latitude,
            municipality.Longitude,
            date.Value,
            ct);

        return Ok(new HistoricalWeatherResponse(
            MunicipalityId: municipality.Id,
            Date: date.Value,
            ThermalFloor: municipality.ThermalFloor ?? weather?.SuggestedThermalFloor,
            Weather: weather));
    }
}
