using ColombiaTravel.Api.Data;
using ColombiaTravel.Api.Dtos;
using ColombiaTravel.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace ColombiaTravel.Api.Services;

public interface IPassportMilestoneService
{
    Task<PassportMilestonesResponse> EvaluateAndSyncAsync(Guid userId, CancellationToken ct = default);
    Task MarkSeenAsync(Guid userId, IReadOnlyCollection<string>? stampKeys, CancellationToken ct = default);
}

/// <summary>
/// Evalúa el progreso real del viajero contra el catálogo PassportMilestones en PostgreSQL
/// y sincroniza de forma idempotente UserPassportStamps (altas y revocaciones).
/// </summary>
public sealed class PassportMilestoneService : IPassportMilestoneService
{
    private readonly AppDbContext _db;

    public PassportMilestoneService(AppDbContext db) => _db = db;

    public async Task<PassportMilestonesResponse> EvaluateAndSyncAsync(Guid userId, CancellationToken ct = default)
    {
        var catalog = await _db.PassportMilestones
            .AsNoTracking()
            .Where(m => m.IsActive)
            .OrderBy(m => m.DisplayOrder)
            .ThenBy(m => m.Id)
            .ToListAsync(ct);

        // Municipios únicos con al menos 1 visita registrada por este usuario
        var visitedMunis = await _db.TripEntries
            .AsNoTracking()
            .Where(t => t.UserId == userId)
            .Select(t => new
            {
                t.MunicipalityId,
                t.Municipality.DepartmentId,
                t.Municipality.ThermalFloor
            })
            .Distinct()
            .ToListAsync(ct);

        var visitedMuniIds = visitedMunis.Select(v => v.MunicipalityId).ToHashSet();
        var visitedDeptIds = visitedMunis.Select(v => v.DepartmentId).ToHashSet();
        var distinctThermalFloors = visitedMunis
            .Where(v => !string.IsNullOrWhiteSpace(v.ThermalFloor))
            .Select(v => v.ThermalFloor!.Trim().ToLowerInvariant())
            .Distinct()
            .Count();

        // Consultamos el municipio hogar para permitir completar al 100% el departamento donde reside el usuario
        // (solo si ya registró al menos una visita en ese departamento).
        var homeInfo = await _db.Users
            .AsNoTracking()
            .Where(u => u.Id == userId && u.HomeMunicipalityId != null)
            .Select(u => u.HomeMunicipalityId)
            .FirstOrDefaultAsync(ct);

        string? homeDeptId = null;
        if (!string.IsNullOrWhiteSpace(homeInfo))
        {
            homeDeptId = await _db.Municipalities
                .AsNoTracking()
                .Where(m => m.Id == homeInfo)
                .Select(m => m.DepartmentId)
                .FirstOrDefaultAsync(ct);
        }

        // Departamentos candidatos a estar al 100% (solo aquellos donde el usuario tiene al menos 1 visita)
        var completedDepts = new List<(string Id, string Code, string Name, int TotalMunicipalities)>();
        if (visitedDeptIds.Count > 0)
        {
            var visitedCountByDept = visitedMunis
                .GroupBy(v => v.DepartmentId)
                .ToDictionary(g => g.Key, g => g.Count());

            var deptRows = await _db.Departments
                .AsNoTracking()
                .Where(d => visitedDeptIds.Contains(d.Id))
                .Select(d => new
                {
                    d.Id,
                    d.Code,
                    d.Name,
                    Total = d.Municipalities.Count()
                })
                .ToListAsync(ct);

            foreach (var d in deptRows)
            {
                if (d.Total <= 0) continue;
                var count = visitedCountByDept.GetValueOrDefault(d.Id);
                if (homeDeptId == d.Id && !string.IsNullOrWhiteSpace(homeInfo) && !visitedMuniIds.Contains(homeInfo))
                {
                    count += 1;
                }
                if (count >= d.Total)
                {
                    completedDepts.Add((d.Id, d.Code, d.Name, d.Total));
                }
            }
        }

        var uniqueMunicipalitiesCount = visitedMuniIds.Count;
        var uniqueDepartmentsCount = visitedDeptIds.Count;
        var completedDepartmentsCount = completedDepts.Count;

        int MetricForRule(string ruleType) => ruleType switch
        {
            "UniqueMunicipalitiesCount" => uniqueMunicipalitiesCount,
            "UniqueDepartmentsCount" => uniqueDepartmentsCount,
            "CompletedDepartmentsCount" => completedDepartmentsCount,
            "DistinctThermalFloorsCount" => distinctThermalFloors,
            _ => 0
        };

        // Sincronizar UserPassportStamps en BD (idempotente)
        var existingStamps = await _db.UserPassportStamps
            .Where(s => s.UserId == userId)
            .ToListAsync(ct);
        var stampByKey = existingStamps.ToDictionary(s => s.StampKey, StringComparer.OrdinalIgnoreCase);

        var expectedKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var now = DateTime.UtcNow;
        var dirty = false;

        foreach (var milestone in catalog)
        {
            var current = MetricForRule(milestone.RuleType);
            if (milestone.TargetValue > 0 && current >= milestone.TargetValue)
            {
                expectedKeys.Add(milestone.Code);
                if (!stampByKey.ContainsKey(milestone.Code))
                {
                    var stamp = new UserPassportStamp
                    {
                        UserId = userId,
                        MilestoneId = milestone.Id,
                        StampKey = milestone.Code,
                        UnlockedAt = now,
                        SeenAt = null
                    };
                    _db.UserPassportStamps.Add(stamp);
                    stampByKey[stamp.StampKey] = stamp;
                    dirty = true;
                }
            }
        }

        foreach (var dept in completedDepts)
        {
            var key = $"DEPT_COMPLETE_{dept.Code}";
            expectedKeys.Add(key);
            if (!stampByKey.ContainsKey(key))
            {
                var stamp = new UserPassportStamp
                {
                    UserId = userId,
                    DepartmentId = dept.Id,
                    StampKey = key,
                    UnlockedAt = now,
                    SeenAt = null
                };
                _db.UserPassportStamps.Add(stamp);
                stampByKey[key] = stamp;
                dirty = true;
            }
        }

        // Revocar sellos que ya no se cumplen (p. ej. si el usuario eliminó una visita)
        foreach (var oldStamp in existingStamps)
        {
            if (!expectedKeys.Contains(oldStamp.StampKey))
            {
                _db.UserPassportStamps.Remove(oldStamp);
                stampByKey.Remove(oldStamp.StampKey);
                dirty = true;
            }
        }

        if (dirty)
        {
            await _db.SaveChangesAsync(ct);
        }

        // Construir respuesta estructurada desde el catálogo + sellos persistidos
        var milestoneDtos = catalog.Select(m =>
        {
            var current = MetricForRule(m.RuleType);
            var target = Math.Max(1, m.TargetValue);
            var progress = Math.Clamp((int)Math.Round(current * 100.0 / target), 0, 100);
            var hasStamp = stampByKey.TryGetValue(m.Code, out var stamp);
            return new PassportMilestoneItemDto(
                Id: m.Id,
                Code: m.Code,
                Category: m.Category,
                Title: m.Title,
                Subtitle: m.Subtitle,
                StampCode: m.StampCode,
                StampKey: m.Code,
                Current: current,
                Target: target,
                ProgressPercent: hasStamp ? 100 : progress,
                Unlocked: hasStamp,
                UnlockedAt: stamp?.UnlockedAt,
                IsNew: hasStamp && stamp!.SeenAt is null);
        }).ToList();

        var completedDeptDtos = completedDepts
            .OrderBy(d => d.Name)
            .Select(d =>
            {
                var key = $"DEPT_COMPLETE_{d.Code}";
                var stamp = stampByKey[key];
                return new DepartmentCompleteStampDto(
                    StampKey: key,
                    DepartmentId: d.Id,
                    DepartmentCode: d.Code,
                    DepartmentName: d.Name,
                    StampCode: $"CO-{d.Code}-100",
                    TotalMunicipalities: d.TotalMunicipalities,
                    UnlockedAt: stamp.UnlockedAt,
                    IsNew: stamp.SeenAt is null);
            })
            .ToList();

        var unlockedCount = milestoneDtos.Count(m => m.Unlocked) + completedDeptDtos.Count;
        var totalCount = milestoneDtos.Count + completedDeptDtos.Count;
        var unseenCount = milestoneDtos.Count(m => m.IsNew) + completedDeptDtos.Count(d => d.IsNew);

        return new PassportMilestonesResponse(
            UnlockedCount: unlockedCount,
            TotalCount: totalCount,
            UnseenCount: unseenCount,
            Milestones: milestoneDtos,
            CompletedDepartments: completedDeptDtos);
    }

    public async Task MarkSeenAsync(
        Guid userId,
        IReadOnlyCollection<string>? stampKeys,
        CancellationToken ct = default)
    {
        var query = _db.UserPassportStamps
            .Where(s => s.UserId == userId && s.SeenAt == null);

        if (stampKeys is { Count: > 0 })
        {
            var normalized = stampKeys
                .Where(k => !string.IsNullOrWhiteSpace(k))
                .Select(k => k.Trim())
                .ToList();
            if (normalized.Count > 0)
                query = query.Where(s => normalized.Contains(s.StampKey));
        }

        var unseen = await query.ToListAsync(ct);
        if (unseen.Count == 0) return;

        var now = DateTime.UtcNow;
        foreach (var s in unseen) s.SeenAt = now;
        await _db.SaveChangesAsync(ct);
    }
}
