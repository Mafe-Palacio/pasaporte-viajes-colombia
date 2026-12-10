using System.Text.Json;
using ColombiaTravel.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace ColombiaTravel.Api.Data;

/// <summary>
/// Carga el catálogo oficial (33 departamentos y 1.122 municipios DIVIPOLA) la primera vez.
/// Si las tablas ya tienen datos, no hace nada.
/// </summary>
public static class DbSeeder
{
    private record DepartmentSeed(string Id, string Code, string Name, string Capital,
        double Latitude, double Longitude, string? Description);

    private record MunicipalitySeed(string Code, string DepartmentCode, string Name,
        double Latitude, double Longitude, string? ThermalFloor);

    private record MilestoneSeed(string Code, string Category, string Title, string Subtitle,
        string StampCode, string RuleType, int TargetValue, int DisplayOrder, bool IsActive);

    private record TravelTagSeed(string Code, string Name, string Icon, int DisplayOrder, bool IsActive);

    private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

    public static async Task SeedAsync(AppDbContext db, string contentRootPath, ILogger logger)
    {
        var seedDir = Path.Combine(contentRootPath, "Data", "Seed");

        if (await db.Departments.AnyAsync())
        {
            await BackfillThermalFloorsAsync(db, seedDir, logger);
            await SeedMilestonesAsync(db, seedDir, logger);
            await SeedTravelTagsAsync(db, seedDir, logger);
            return;
        }

        var departments = JsonSerializer.Deserialize<List<DepartmentSeed>>(
            await File.ReadAllTextAsync(Path.Combine(seedDir, "departments.json")), JsonOptions)
            ?? throw new InvalidOperationException("departments.json vacío o inválido.");

        var municipalities = JsonSerializer.Deserialize<List<MunicipalitySeed>>(
            await File.ReadAllTextAsync(Path.Combine(seedDir, "municipalities.json")), JsonOptions)
            ?? throw new InvalidOperationException("municipalities.json vacío o inválido.");

        var deptIdByCode = departments.ToDictionary(d => d.Code, d => d.Id);

        db.Departments.AddRange(departments.Select(d => new Department
        {
            Id = d.Id,
            Code = d.Code,
            Name = d.Name,
            Capital = d.Capital,
            Latitude = d.Latitude,
            Longitude = d.Longitude,
            Description = d.Description,
            TotalMunicipalities = municipalities.Count(m => m.DepartmentCode == d.Code)
        }));

        db.Municipalities.AddRange(municipalities.Select(m => new Municipality
        {
            Id = m.Code,
            Name = m.Name,
            DepartmentId = deptIdByCode[m.DepartmentCode],
            Latitude = m.Latitude,
            Longitude = m.Longitude,
            ThermalFloor = m.ThermalFloor
        }));

        await db.SaveChangesAsync();
        logger.LogInformation("Seed completado: {D} departamentos, {M} municipios.",
            departments.Count, municipalities.Count);

        await SeedMilestonesAsync(db, seedDir, logger);
        await SeedTravelTagsAsync(db, seedDir, logger);
    }

    /// <summary>
    /// Siembra o actualiza de forma idempotente el catálogo TravelTags desde travel-tags.json.
    /// </summary>
    private static async Task SeedTravelTagsAsync(AppDbContext db, string seedDir, ILogger logger)
    {
        var jsonPath = Path.Combine(seedDir, "travel-tags.json");
        if (!File.Exists(jsonPath)) return;

        var seedItems = JsonSerializer.Deserialize<List<TravelTagSeed>>(
            await File.ReadAllTextAsync(jsonPath), JsonOptions);
        if (seedItems is null || seedItems.Count == 0) return;

        var existing = await db.TravelTags.ToDictionaryAsync(t => t.Code);
        var inserted = 0;
        var updated = 0;

        foreach (var item in seedItems)
        {
            if (existing.TryGetValue(item.Code, out var current))
            {
                if (current.Name != item.Name ||
                    current.Icon != item.Icon ||
                    current.DisplayOrder != item.DisplayOrder ||
                    current.IsActive != item.IsActive)
                {
                    current.Name = item.Name;
                    current.Icon = item.Icon;
                    current.DisplayOrder = item.DisplayOrder;
                    current.IsActive = item.IsActive;
                    updated++;
                }
            }
            else
            {
                db.TravelTags.Add(new TravelTag
                {
                    Code = item.Code,
                    Name = item.Name,
                    Icon = item.Icon,
                    DisplayOrder = item.DisplayOrder,
                    IsActive = item.IsActive
                });
                inserted++;
            }
        }

        if (inserted > 0 || updated > 0)
        {
            await db.SaveChangesAsync();
            logger.LogInformation(
                "Catálogo TravelTags sincronizado: {Inserted} creados, {Updated} actualizados.",
                inserted, updated);
        }
    }

    /// <summary>
    /// Siembra o actualiza de forma idempotente el catálogo de hitos del pasaporte desde milestones.json.
    /// </summary>
    private static async Task SeedMilestonesAsync(AppDbContext db, string seedDir, ILogger logger)
    {
        var jsonPath = Path.Combine(seedDir, "milestones.json");
        if (!File.Exists(jsonPath)) return;

        var seedItems = JsonSerializer.Deserialize<List<MilestoneSeed>>(
            await File.ReadAllTextAsync(jsonPath), JsonOptions);
        if (seedItems is null || seedItems.Count == 0) return;

        var existing = await db.PassportMilestones.ToDictionaryAsync(m => m.Code);
        var inserted = 0;
        var updated = 0;

        foreach (var item in seedItems)
        {
            if (existing.TryGetValue(item.Code, out var current))
            {
                if (current.Category != item.Category ||
                    current.Title != item.Title ||
                    current.Subtitle != item.Subtitle ||
                    current.StampCode != item.StampCode ||
                    current.RuleType != item.RuleType ||
                    current.TargetValue != item.TargetValue ||
                    current.DisplayOrder != item.DisplayOrder ||
                    current.IsActive != item.IsActive)
                {
                    current.Category = item.Category;
                    current.Title = item.Title;
                    current.Subtitle = item.Subtitle;
                    current.StampCode = item.StampCode;
                    current.RuleType = item.RuleType;
                    current.TargetValue = item.TargetValue;
                    current.DisplayOrder = item.DisplayOrder;
                    current.IsActive = item.IsActive;
                    updated++;
                }
            }
            else
            {
                db.PassportMilestones.Add(new PassportMilestone
                {
                    Code = item.Code,
                    Category = item.Category,
                    Title = item.Title,
                    Subtitle = item.Subtitle,
                    StampCode = item.StampCode,
                    RuleType = item.RuleType,
                    TargetValue = item.TargetValue,
                    DisplayOrder = item.DisplayOrder,
                    IsActive = item.IsActive
                });
                inserted++;
            }
        }

        if (inserted > 0 || updated > 0)
        {
            await db.SaveChangesAsync();
            logger.LogInformation(
                "Catálogo PassportMilestones sincronizado: {Inserted} creados, {Updated} actualizados.",
                inserted, updated);
        }
    }

    /// <summary>
    /// Rellena ThermalFloor en municipios ya sembrados previamente (operación idempotente).
    /// </summary>
    private static async Task BackfillThermalFloorsAsync(AppDbContext db, string seedDir, ILogger logger)
    {
        if (!await db.Municipalities.AnyAsync(m => m.ThermalFloor == null))
            return;

        var jsonPath = Path.Combine(seedDir, "municipalities.json");
        if (!File.Exists(jsonPath)) return;

        var seedItems = JsonSerializer.Deserialize<List<MunicipalitySeed>>(
            await File.ReadAllTextAsync(jsonPath), JsonOptions);
        if (seedItems is null || seedItems.Count == 0) return;

        var floorByCode = seedItems
            .Where(s => !string.IsNullOrWhiteSpace(s.ThermalFloor))
            .ToDictionary(s => s.Code, s => s.ThermalFloor!);
        if (floorByCode.Count == 0) return;

        var missing = await db.Municipalities
            .Where(m => m.ThermalFloor == null)
            .ToListAsync();

        var updated = 0;
        foreach (var muni in missing)
        {
            if (floorByCode.TryGetValue(muni.Id, out var floor))
            {
                muni.ThermalFloor = floor;
                updated++;
            }
        }

        if (updated > 0)
        {
            await db.SaveChangesAsync();
            logger.LogInformation("Piso térmico actualizado en {Count} municipios del catálogo.", updated);
        }
    }
}
