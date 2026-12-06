using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using ColombiaTravel.Api.Dtos;
using Microsoft.Extensions.Caching.Memory;

namespace ColombiaTravel.Api.Services;

public interface IWeatherService
{
    Task<HistoricalWeatherDto?> GetHistoricalAsync(
        string municipalityId,
        double latitude,
        double longitude,
        DateOnly date,
        CancellationToken ct = default);
}

/// <summary>
/// Consulta el clima histórico en Open-Meteo con timeout estricto de 3 segundos (RNF-06).
/// Si Open-Meteo falla, supera el tiempo límite o la fecha es futura, devuelve null sin bloquear el guardado.
/// </summary>
public class WeatherService : IWeatherService
{
    private static readonly TimeSpan RequestBudget = TimeSpan.FromSeconds(3);
    private const string DailyFields =
        "weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,wind_speed_10m_max";

    private readonly HttpClient _http;
    private readonly IMemoryCache _cache;
    private readonly ILogger<WeatherService> _logger;

    public WeatherService(HttpClient http, IMemoryCache cache, ILogger<WeatherService> logger)
    {
        _http = http;
        _cache = cache;
        _logger = logger;
    }

    public async Task<HistoricalWeatherDto?> GetHistoricalAsync(
        string municipalityId,
        double latitude,
        double longitude,
        DateOnly date,
        CancellationToken ct = default)
    {
        if (!IsValidCoordinates(latitude, longitude))
            return null;

        var todayBogota = GetTodayBogota();
        if (date > todayBogota)
            return null; // Fecha futura: sin historial disponible

        var cacheKey = $"weather:v1:{municipalityId}:{date:yyyy-MM-dd}";
        if (_cache.TryGetValue(cacheKey, out HistoricalWeatherDto? cached))
            return cached;

        var daysAgo = todayBogota.DayNumber - date.DayNumber;

        using var budgetCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        budgetCts.CancelAfter(RequestBudget);

        HistoricalWeatherDto? result = null;
        if (daysAgo > 7)
        {
            result = await FetchOpenMeteoAsync(
                "https://archive-api.open-meteo.com/v1/archive",
                latitude, longitude, date, budgetCts.Token);

            if (result is null && !budgetCts.IsCancellationRequested)
            {
                result = await FetchOpenMeteoAsync(
                    "https://api.open-meteo.com/v1/forecast",
                    latitude, longitude, date, budgetCts.Token);
            }
        }
        else
        {
            result = await FetchOpenMeteoAsync(
                "https://api.open-meteo.com/v1/forecast",
                latitude, longitude, date, budgetCts.Token);
        }

        if (result is not null)
        {
            var ttl = daysAgo >= 1 ? TimeSpan.FromHours(12) : TimeSpan.FromMinutes(30);
            _cache.Set(cacheKey, result, ttl);
        }

        return result;
    }

    private async Task<HistoricalWeatherDto?> FetchOpenMeteoAsync(
        string baseUrl,
        double latitude,
        double longitude,
        DateOnly date,
        CancellationToken ct)
    {
        var latStr = latitude.ToString("0.######", CultureInfo.InvariantCulture);
        var lngStr = longitude.ToString("0.######", CultureInfo.InvariantCulture);
        var isoDate = date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

        var url =
            $"{baseUrl}?latitude={latStr}&longitude={lngStr}&start_date={isoDate}&end_date={isoDate}" +
            $"&daily={DailyFields}&timezone=America%2FBogota";

        try
        {
            using var res = await _http.GetAsync(url, ct);
            if (!res.IsSuccessStatusCode)
            {
                _logger.LogWarning("Open-Meteo devolvió HTTP {Status} para {Url}", (int)res.StatusCode, baseUrl);
                return null;
            }

            await using var stream = await res.Content.ReadAsStreamAsync(ct);
            var payload = await JsonSerializer.DeserializeAsync<OpenMeteoResponse>(stream, cancellationToken: ct);
            return ParseResponse(payload);
        }
        catch (OperationCanceledException)
        {
            _logger.LogWarning("Open-Meteo superó el timeout de 3 s ({BaseUrl}).", baseUrl);
            return null;
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException)
        {
            _logger.LogWarning(ex, "Error consultando Open-Meteo ({BaseUrl}).", baseUrl);
            return null;
        }
    }

    private static HistoricalWeatherDto? ParseResponse(OpenMeteoResponse? payload)
    {
        var daily = payload?.Daily;
        if (daily is null) return null;

        var rawMax = daily.Temperature2mMax?.FirstOrDefault();
        var rawMin = daily.Temperature2mMin?.FirstOrDefault();
        var rawMean = daily.Temperature2mMean?.FirstOrDefault();
        var rawCode = daily.WeatherCode?.FirstOrDefault();
        var rawPrecip = daily.PrecipitationSum?.FirstOrDefault();
        var rawWind = daily.WindSpeed10mMax?.FirstOrDefault();

        if (!rawMax.HasValue && !rawMin.HasValue && !rawMean.HasValue)
            return null;

        var mean = rawMean
            ?? (rawMax.HasValue && rawMin.HasValue ? (rawMax.Value + rawMin.Value) / 2.0 : rawMax ?? rawMin!.Value);
        var max = rawMax ?? mean;
        var min = rawMin ?? mean;
        var precip = rawPrecip.HasValue ? Math.Max(0.0, rawPrecip.Value) : 0.0;
        var wind = rawWind.HasValue ? Math.Max(0.0, rawWind.Value) : 0.0;
        var code = rawCode ?? 0;

        int? elevationM = payload!.Elevation.HasValue && double.IsFinite(payload.Elevation.Value)
            ? (int)Math.Round(payload.Elevation.Value)
            : null;

        var (condition, icon) = DescribeWeather(code, wind, precip);
        if (condition.Length > 50) condition = condition[..50];

        return new HistoricalWeatherDto(
            WeatherAvgTempC: Math.Round((decimal)mean, 1, MidpointRounding.AwayFromZero),
            WeatherCondition: condition,
            TempMaxC: Math.Round((decimal)max, 1, MidpointRounding.AwayFromZero),
            TempMinC: Math.Round((decimal)min, 1, MidpointRounding.AwayFromZero),
            PrecipitationMm: Math.Round((decimal)precip, 1, MidpointRounding.AwayFromZero),
            WindMaxKmh: Math.Round((decimal)wind, 1, MidpointRounding.AwayFromZero),
            WeatherCode: code,
            Icon: icon,
            ElevationM: elevationM,
            SuggestedThermalFloor: SuggestThermalFloor(elevationM));
    }

    private static string? SuggestThermalFloor(int? elevationM)
    {
        if (!elevationM.HasValue) return null;
        if (elevationM.Value < 1000) return "caliente";
        if (elevationM.Value <= 2000) return "templado";
        if (elevationM.Value <= 3000) return "frio";
        return "paramo";
    }

    private static (string Description, string Icon) DescribeWeather(int code, double windMax, double precipMm)
    {
        var (baseDesc, icon) = code switch
        {
            0 => ("Despejado", "sun"),
            1 => ("Mayormente despejado", "cloud-sun"),
            2 => ("Parcialmente nublado", "cloud-sun"),
            3 => ("Nublado", "cloud"),
            >= 45 and <= 48 => ("Niebla", "cloud-fog"),
            >= 51 and <= 57 => ("Llovizna", "cloud-drizzle"),
            >= 61 and <= 67 => ("Lluvia", "cloud-rain"),
            >= 71 and <= 77 or 85 or 86 => ("Nieve", "snowflake"),
            >= 80 and <= 82 => ("Chubascos", "cloud-rain"),
            >= 95 and <= 99 => ("Tormenta eléctrica", "cloud-lightning"),
            _ => ("Parcialmente nublado", "cloud-sun")
        };

        var extras = new List<string>(2);
        if (windMax >= 25) extras.Add("con brisa");
        if (precipMm >= 5) extras.Add("con lluvias");

        var description = extras.Count > 0 ? $"{baseDesc} {string.Join(" y ", extras)}" : baseDesc;
        return (description, icon);
    }

    private static bool IsValidCoordinates(double lat, double lng)
    {
        if (!double.IsFinite(lat) || !double.IsFinite(lng)) return false;
        if (lat == 0 && lng == 0) return false;
        return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    }

    private static DateOnly GetTodayBogota()
    {
        try
        {
            var tz = TimeZoneInfo.FindSystemTimeZoneById("SA Pacific Standard Time");
            return DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz));
        }
        catch
        {
            try
            {
                var tz = TimeZoneInfo.FindSystemTimeZoneById("America/Bogota");
                return DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz));
            }
            catch
            {
                return DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-5));
            }
        }
    }

    private sealed class OpenMeteoResponse
    {
        [JsonPropertyName("elevation")]
        public double? Elevation { get; set; }

        [JsonPropertyName("daily")]
        public OpenMeteoDaily? Daily { get; set; }
    }

    private sealed class OpenMeteoDaily
    {
        [JsonPropertyName("weather_code")]
        public int?[]? WeatherCode { get; set; }

        [JsonPropertyName("temperature_2m_max")]
        public double?[]? Temperature2mMax { get; set; }

        [JsonPropertyName("temperature_2m_min")]
        public double?[]? Temperature2mMin { get; set; }

        [JsonPropertyName("temperature_2m_mean")]
        public double?[]? Temperature2mMean { get; set; }

        [JsonPropertyName("precipitation_sum")]
        public double?[]? PrecipitationSum { get; set; }

        [JsonPropertyName("wind_speed_10m_max")]
        public double?[]? WindSpeed10mMax { get; set; }
    }
}
