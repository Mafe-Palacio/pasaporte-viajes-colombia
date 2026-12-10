using ColombiaTravel.Api.Dtos;
using ColombiaTravel.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace ColombiaTravel.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<ApplicationUser> Users => Set<ApplicationUser>();
    public DbSet<Department> Departments => Set<Department>();
    public DbSet<Municipality> Municipalities => Set<Municipality>();
    public DbSet<TripEntry> TripEntries => Set<TripEntry>();
    public DbSet<ExpenseLog> Expenses => Set<ExpenseLog>();
    public DbSet<TripPhoto> TripPhotos => Set<TripPhoto>();
    public DbSet<PassportMilestone> PassportMilestones => Set<PassportMilestone>();
    public DbSet<UserPassportStamp> UserPassportStamps => Set<UserPassportStamp>();
    public DbSet<TravelTag> TravelTags => Set<TravelTag>();
    public DbSet<TripEntryTag> TripEntryTags => Set<TripEntryTag>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<ApplicationUser>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.HasIndex(u => u.RefreshTokenHash);

            // "Mi hogar": si se borra el municipio, solo se limpia la referencia
            e.HasOne<Municipality>()
             .WithMany()
             .HasForeignKey(u => u.HomeMunicipalityId)
             .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<Department>(e =>
        {
            e.HasIndex(d => d.Code).IsUnique();
        });

        modelBuilder.Entity<Municipality>(e =>
        {
            e.HasIndex(m => m.DepartmentId);
            e.Property(m => m.ThermalFloor).HasMaxLength(20);
            e.HasOne(m => m.Department)
             .WithMany(d => d.Municipalities)
             .HasForeignKey(m => m.DepartmentId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<TripEntry>(e =>
        {
            e.HasIndex(t => new { t.UserId, t.MunicipalityId });
            e.HasIndex(t => t.TripDate);
            e.Property(t => t.EndDate).HasColumnType("date");
            e.Property(t => t.TravelersCount).HasDefaultValue(1).IsRequired();
            e.Property(t => t.Accommodation).HasMaxLength(150);
            e.Property(t => t.WeatherAvgTempC).HasPrecision(4, 1);
            e.Property(t => t.WeatherCondition).HasMaxLength(50);
            e.Property(t => t.UpdatedAt).IsRequired();
            e.Property(t => t.Companions)
             .HasColumnType("text[]")
             .HasDefaultValueSql("'{}'::text[]")
             .IsRequired();

            // Restrict: no se debe poder borrar un municipio del catálogo con viajes
            e.HasOne(t => t.Municipality)
             .WithMany(m => m.TripEntries)
             .HasForeignKey(t => t.MunicipalityId)
             .OnDelete(DeleteBehavior.Restrict);

            // Si se borra el usuario, se borran sus viajes
            e.HasOne(t => t.User)
             .WithMany(u => u.TripEntries)
             .HasForeignKey(t => t.UserId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ExpenseLog>(e =>
        {
            e.HasIndex(x => x.TripEntryId);
            e.HasOne(x => x.TripEntry)
             .WithMany(t => t.Expenses)
             .HasForeignKey(x => x.TripEntryId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<TripPhoto>(e =>
        {
            e.HasIndex(p => p.TripEntryId);
            e.Property(p => p.Title).HasMaxLength(120);
            e.HasOne(p => p.TripEntry)
             .WithMany(t => t.Photos)
             .HasForeignKey(p => p.TripEntryId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PassportMilestone>(e =>
        {
            e.HasIndex(m => m.Code).IsUnique();
            e.Property(m => m.Code).HasMaxLength(60).IsRequired();
            e.Property(m => m.Category).HasMaxLength(30).IsRequired();
            e.Property(m => m.Title).HasMaxLength(100).IsRequired();
            e.Property(m => m.Subtitle).HasMaxLength(200).IsRequired();
            e.Property(m => m.StampCode).HasMaxLength(40).IsRequired();
            e.Property(m => m.RuleType).HasMaxLength(40).IsRequired();
            e.Property(m => m.IsActive).HasDefaultValue(true);
        });

        modelBuilder.Entity<UserPassportStamp>(e =>
        {
            e.HasIndex(s => new { s.UserId, s.StampKey }).IsUnique();
            e.HasIndex(s => new { s.UserId, s.SeenAt });
            e.Property(s => s.StampKey).HasMaxLength(80).IsRequired();

            e.HasOne(s => s.User)
             .WithMany()
             .HasForeignKey(s => s.UserId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(s => s.Milestone)
             .WithMany()
             .HasForeignKey(s => s.MilestoneId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(s => s.Department)
             .WithMany()
             .HasForeignKey(s => s.DepartmentId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<TravelTag>(e =>
        {
            e.HasIndex(t => t.Code).IsUnique();
            e.Property(t => t.Code).HasMaxLength(40).IsRequired();
            e.Property(t => t.Name).HasMaxLength(60).IsRequired();
            e.Property(t => t.Icon).HasMaxLength(40).IsRequired();
            e.Property(t => t.IsActive).HasDefaultValue(true);
        });

        modelBuilder.Entity<TripEntryTag>(e =>
        {
            e.HasKey(tt => new { tt.TripEntryId, tt.TravelTagId });

            e.HasOne(tt => tt.TripEntry)
             .WithMany(t => t.TripTags)
             .HasForeignKey(tt => tt.TripEntryId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(tt => tt.TravelTag)
             .WithMany(tag => tag.TripTags)
             .HasForeignKey(tt => tt.TravelTagId)
             .OnDelete(DeleteBehavior.Cascade);
        });
    }

    /// <summary>
    /// Departamentos con el progreso del usuario (visitados / total), en una sola consulta SQL.
    /// Un municipio cuenta como visitado si el usuario tiene al menos un viaje ahí o es su hogar.
    /// </summary>
    public async Task<List<DepartmentDto>> GetDepartmentsForUserAsync(
        Guid userId, string? homeMunicipalityId, CancellationToken ct = default)
    {
        var rows = await Departments
            .AsNoTracking()
            .OrderBy(d => d.Name)
            .Select(d => new
            {
                d.Id,
                d.Code,
                d.Name,
                d.Capital,
                d.Latitude,
                d.Longitude,
                d.Description,
                Total = d.Municipalities.Count(),
                Visited = d.Municipalities.Count(m =>
                    m.Id == homeMunicipalityId ||
                    m.TripEntries.Any(t => t.UserId == userId))
            })
            .ToListAsync(ct);

        return rows.Select(r => new DepartmentDto
        {
            Id = r.Id,
            Code = r.Code,
            Name = r.Name,
            Capital = r.Capital,
            Latitude = r.Latitude,
            Longitude = r.Longitude,
            Description = r.Description,
            TotalMunicipalities = r.Total,
            VisitedMunicipalities = r.Visited,
            RemainingMunicipalities = r.Total - r.Visited,
            IsVisited = r.Visited > 0,
            ProgressPercentage = r.Total > 0 ? (int)Math.Round(r.Visited * 100.0 / r.Total) : 0
        }).ToList();
    }
}
