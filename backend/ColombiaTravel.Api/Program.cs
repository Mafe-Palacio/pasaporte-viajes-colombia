using System.Text;
using System.Threading.RateLimiting;
using ColombiaTravel.Api.Data;
using ColombiaTravel.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Serilog;
using Serilog.Events;

var builder = WebApplication.CreateBuilder(args);

// ───────────── Logs estructurados (Serilog — Secc. 10.5) ─────────────
builder.Host.UseSerilog((context, services, configuration) =>
{
    configuration
        .ReadFrom.Configuration(context.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext();
});

// ───────────── Base de datos (Neon / PostgreSQL) ─────────────
var rawConnection = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(rawConnection))
    throw new InvalidOperationException(
        "Falta la cadena de conexión 'ConnectionStrings:DefaultConnection'. " +
        "Configúrala con 'Administrar secretos de usuario' (ver backend/README.md).");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        ConnectionStringHelper.Normalize(rawConnection),
        // Neon "duerme" la base cuando no se usa: reintentamos si la primera conexión falla.
        npgsql => npgsql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(5), errorCodesToAdd: null)));

// ───────────── JWT ─────────────
builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
var jwt = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
if (string.IsNullOrWhiteSpace(jwt.Key) || jwt.Key.Length < 32)
    throw new InvalidOperationException(
        "Falta 'Jwt:Key' o es muy corta (mínimo 32 caracteres). Configúrala con 'Administrar secretos de usuario'.");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwt.Issuer,
            ValidateAudience = true,
            ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1)
        };
    });
builder.Services.AddAuthorization();

// ───────────── Contrato estándar de errores (ProblemDetails — P-09) ─────────────
builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = ctx =>
    {
        ctx.ProblemDetails.Instance = ctx.HttpContext.Request.Path;
        ctx.ProblemDetails.Extensions["traceId"] = ctx.HttpContext.TraceIdentifier;
    };
});
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

// ───────────── Rate Limiting en autenticación (P-08) ─────────────
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, token) =>
    {
        var retrySeconds = 60;
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            retrySeconds = Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds));

        context.HttpContext.Response.Headers.RetryAfter = retrySeconds.ToString();
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        context.HttpContext.Response.ContentType = "application/problem+json";

        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status429TooManyRequests,
            Title = "Demasiados intentos",
            Detail = $"Has superado el límite de intentos de autenticación. Espera {retrySeconds} segundos e inténtalo de nuevo.",
            Instance = context.HttpContext.Request.Path,
            Type = "https://httpstatuses.com/429"
        };
        problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
        await context.HttpContext.Response.WriteAsJsonAsync(
            problem,
            options: null,
            contentType: "application/problem+json; charset=utf-8",
            cancellationToken: token);
    };

    options.AddPolicy("auth-strict", httpContext =>
    {
        var ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: ip,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });
});

// ───────────── Servicios propios ─────────────
builder.Services.AddMemoryCache();
builder.Services.AddHttpClient<IWeatherService, WeatherService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(3);
});
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<IPassportMilestoneService, PassportMilestoneService>();
// Fotos: si hay 'Storage:ServiceUrl' usamos Neon Object Storage (S3); si no, la carpeta local /uploads.
builder.Services.Configure<StorageOptions>(builder.Configuration.GetSection(StorageOptions.SectionName));
if (!string.IsNullOrWhiteSpace(builder.Configuration["Storage:ServiceUrl"]))
    builder.Services.AddSingleton<IPhotoStorage, S3PhotoStorage>();
else
    builder.Services.AddSingleton<IPhotoStorage, LocalPhotoStorage>();

// ───────────── CORS estricto por entorno (RNF-03 / Secc. 10.5) ─────────────
var configuredOrigins = (builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? Array.Empty<string>())
    .Select(o => o.Trim().TrimEnd('/'))
    .Where(o => !string.IsNullOrWhiteSpace(o))
    .ToArray();

var safeOrigins = builder.Environment.IsDevelopment()
    ? configuredOrigins
    : configuredOrigins.Where(o => o != "*").ToArray();

if (safeOrigins.Length == 0)
{
    safeOrigins = builder.Environment.IsDevelopment()
        ? new[] { "http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:5173" }
        : new[] { "https://pasaporte-viajes-colombia.vercel.app", "https://mafe-palacio.github.io" };
}

builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
{
    if (builder.Environment.IsDevelopment() && safeOrigins.Contains("*"))
        p.AllowAnyOrigin();
    else
        p.WithOrigins(safeOrigins);

    p.AllowAnyHeader()
     .AllowAnyMethod()
     .WithExposedHeaders("X-Total-Count", "X-Page", "X-Page-Size", "X-Total-Pages", "Retry-After", "Content-Disposition");
}));

// ───────────── Controladores + Swagger ─────────────
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "Pasaporte Familiar API", Version = "v1" });

    // Botón "Authorize" en Swagger para probar endpoints protegidos
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Pega aquí solo el token (sin la palabra Bearer)."
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme { Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" } },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// ───────────── Crear/actualizar tablas y cargar catálogo al iniciar ─────────────
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();

    if (db.Database.IsRelational())
        await db.Database.MigrateAsync();
    else
        await db.Database.EnsureCreatedAsync();
    await DbSeeder.SeedAsync(db, app.Environment.ContentRootPath, logger);
}

// ───────────── Pipeline HTTP ─────────────
app.UseExceptionHandler();
app.UseStatusCodePages();

app.UseSerilogRequestLogging(options =>
{
    options.GetLevel = (httpContext, _, ex) =>
    {
        if (ex is not null || httpContext.Response.StatusCode >= 500)
            return LogEventLevel.Error;
        if (httpContext.Request.Path.StartsWithSegments("/api/health"))
            return LogEventLevel.Debug;
        return LogEventLevel.Information;
    };
});

if (app.Environment.IsDevelopment() || app.Configuration.GetValue<bool>("Swagger:Enabled"))
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

if (!app.Environment.IsDevelopment() && !app.Environment.IsEnvironment("Testing"))
    app.UseHttpsRedirection();

// Solo con almacenamiento local: sirve las fotos guardadas en /uploads
if (app.Services.GetRequiredService<IPhotoStorage>() is LocalPhotoStorage localStorage)
{
    app.UseStaticFiles(new StaticFileOptions
    {
        FileProvider = new PhysicalFileProvider(localStorage.RootPath),
        RequestPath = LocalPhotoStorage.RequestPath
    });
}

app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();

public partial class Program { }
