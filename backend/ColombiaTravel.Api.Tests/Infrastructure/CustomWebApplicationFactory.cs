using System.Collections.Concurrent;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using ColombiaTravel.Api.Data;
using ColombiaTravel.Api.Dtos;
using ColombiaTravel.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace ColombiaTravel.Api.Tests.Infrastructure;

/// <summary>
/// Doble de almacenamiento en memoria para pruebas: nunca toca AWS S3 ni el disco local.
/// </summary>
public sealed class FakePhotoStorage : IPhotoStorage
{
    private readonly ConcurrentDictionary<string, (byte[] Bytes, string ContentType)> _store = new();

    public Task<string> SaveAsync(Guid userId, IFormFile file, CancellationToken ct)
    {
        using var ms = new MemoryStream();
        file.CopyTo(ms);
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (string.IsNullOrWhiteSpace(ext)) ext = ".webp";
        var key = $"{userId:N}/{Guid.NewGuid():N}{ext}";
        _store[key] = (ms.ToArray(), file.ContentType);
        return Task.FromResult(key);
    }

    public string GetUrl(string key) => $"https://test-storage.local/{key}";

    public Task<(Stream Content, string ContentType)?> OpenReadAsync(string key, CancellationToken ct = default)
    {
        if (!_store.TryGetValue(key, out var entry))
            return Task.FromResult<(Stream Content, string ContentType)?>(null);
        Stream stream = new MemoryStream(entry.Bytes);
        return Task.FromResult<(Stream Content, string ContentType)?>((stream, entry.ContentType));
    }

    public Task DeleteAsync(string key, CancellationToken ct = default)
    {
        _store.TryRemove(key, out _);
        return Task.CompletedTask;
    }

    public int StoredCount => _store.Count;
}

/// <summary>
/// Doble controlable de Open-Meteo para probar resiliencia ante timeout/fallo (RNF-06) y respuestas exitosas.
/// </summary>
public sealed class FakeWeatherService : IWeatherService
{
    public bool SimulateFailureOrTimeout { get; set; }

    public HistoricalWeatherDto? NextSuccessResult { get; set; } = new(
        WeatherAvgTempC: 21.5m,
        WeatherCondition: "Parcialmente nublado",
        TempMaxC: 25.0m,
        TempMinC: 17.5m,
        PrecipitationMm: 1.2m,
        WindMaxKmh: 12.0m,
        WeatherCode: 2,
        Icon: "partly-cloudy",
        ElevationM: 1495,
        SuggestedThermalFloor: "templado");

    public Task<HistoricalWeatherDto?> GetHistoricalAsync(
        string municipalityId,
        double latitude,
        double longitude,
        DateOnly date,
        CancellationToken ct)
    {
        // El WeatherService real atrapa timeouts/excepciones de Open-Meteo y devuelve null
        // para garantizar degradación elegante (200 OK con weather: null).
        if (SimulateFailureOrTimeout)
            return Task.FromResult<HistoricalWeatherDto?>(null);

        return Task.FromResult(NextSuccessResult);
    }
}

/// <summary>
/// Fábrica de servidor de pruebas en memoria completamente aislada de Neon PostgreSQL y AWS S3.
/// </summary>
public sealed class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _databaseName = $"ColombiaTravel_Tests_{Guid.NewGuid():N}";

    public FakePhotoStorage PhotoStorage { get; } = new();
    public FakeWeatherService WeatherService { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        // UseSetting inyecta configuración ANTES de que Program.cs ejecute builder.Configuration[...]
        builder.UseSetting("ConnectionStrings:DefaultConnection", "Host=localhost;Database=unused_in_tests;Username=test;Password=test");
        builder.UseSetting("Jwt:Key", "SuperSecretTestingJwtKey_ColombiaTravel_QA_Suite_2026!");
        builder.UseSetting("Jwt:Issuer", "ColombiaTravel.Tests");
        builder.UseSetting("Jwt:Audience", "ColombiaTravel.Tests.Client");
        builder.UseSetting("Jwt:AccessTokenMinutes", "60");
        builder.UseSetting("Jwt:RefreshTokenDays", "7");
        builder.UseSetting("Storage:ServiceUrl", "");
        builder.UseSetting("Cors:Origins:0", "http://localhost:3000");

        builder.ConfigureServices(services =>
        {
            // Removemos cualquier configuración previa de Npgsql/EF Core antes de registrar InMemory
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.RemoveAll<AppDbContext>();

            services.AddDbContext<AppDbContext>(options =>
                options.UseInMemoryDatabase(_databaseName));

            // Reemplazamos S3/disco y Open-Meteo por dobles controlables
            services.RemoveAll<IPhotoStorage>();
            services.AddSingleton<IPhotoStorage>(PhotoStorage);

            services.RemoveAll<IWeatherService>();
            services.AddSingleton<IWeatherService>(WeatherService);
        });
    }

    public async Task<(HttpClient Client, AuthResponse Auth)> CreateAuthenticatedClientAsync(
        string name,
        string email,
        string password = "PasswordSeguro123!")
    {
        var client = CreateClient();
        var res = await client.PostAsJsonAsync("/api/auth/register", new RegisterRequest
        {
            Name = name,
            Email = email,
            Password = password
        });
        res.EnsureSuccessStatusCode();
        var auth = await res.Content.ReadFromJsonAsync<AuthResponse>()
            ?? throw new InvalidOperationException("AuthResponse vacío en CreateAuthenticatedClientAsync.");

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);
        return (client, auth);
    }
}
