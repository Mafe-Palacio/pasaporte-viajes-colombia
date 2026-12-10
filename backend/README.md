# Backend API — Pasaporte de Viajes Colombia (`.NET 10`)

API REST construida en **C# / ASP.NET Core (`.NET 10.0`)** con **Entity Framework Core**, **PostgreSQL (Neon)**, almacenamiento de fotografías compatible con **S3 (Neon Object Storage)**, logging estructurado con **Serilog** y documentación interactiva **Swagger/OpenAPI**.

---

## 1. Requisitos Previos

- **.NET 10 SDK** (verifica con `dotnet --version`).
- Una base de datos **PostgreSQL** (local o en la nube, como **Neon**).
- *(Opcional)* Un bucket compatible con **AWS S3** (como Neon Object Storage o Cloudflare R2). Si no se configura `Storage:ServiceUrl`, la API guarda las fotografías automáticamente en la carpeta local `/uploads`.

---

## 2. Configuración de Secretos Locales (`User Secrets`)

`ColombiaTravel.Api.csproj` ya define `<UserSecretsId>colombia-travel-api-7f3c2a91</UserSecretsId>`. Nunca guardes contraseñas ni llaves reales en `appsettings.json`.

### Opción A: Por línea de comandos (PowerShell / terminal)

Desde `backend/ColombiaTravel.Api`:

```powershell
# Obligatorios
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "postgresql://usuario:clave@ep-tu-instancia.neon.tech/neondb?sslmode=require"
dotnet user-secrets set "Jwt:Key" "REEMPLAZA_POR_UNA_CLAVE_ALEATORIA_DE_AL_MENOS_32_CARACTERES"

# Opcionales: almacenamiento en bucket S3 privado (si se omiten, usa /uploads local)
dotnet user-secrets set "Storage:ServiceUrl" "https://tu-endpoint-s3"
dotnet user-secrets set "Storage:Region" "us-east-2"
dotnet user-secrets set "Storage:Bucket" "tu-bucket-privado"
dotnet user-secrets set "Storage:AccessKey" "tu-access-key"
dotnet user-secrets set "Storage:SecretKey" "tu-secret-key"
dotnet user-secrets set "Storage:UrlExpiryMinutes" "60"
```

### Opción B: Desde Visual Studio

1. Abre `backend/ColombiaTravel.sln`.
2. Clic derecho sobre el proyecto **`ColombiaTravel.Api`** → **Administrar secretos de usuario** (*Manage User Secrets*).
3. Pega la estructura JSON con tus credenciales:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "postgresql://usuario:clave@host/neondb?sslmode=require"
  },
  "Jwt": {
    "Key": "REEMPLAZA_POR_UNA_CLAVE_ALEATORIA_DE_AL_MENOS_32_CARACTERES"
  },
  "Storage": {
    "ServiceUrl": "https://tu-endpoint-s3",
    "Region": "us-east-2",
    "Bucket": "tu-bucket-privado",
    "AccessKey": "...",
    "SecretKey": "...",
    "UrlExpiryMinutes": 60
  }
}
```

> **Nota:** `ConnectionStringHelper.Normalize(...)` acepta tanto cadenas estándar de Npgsql (`Host=...;Database=...`) como URLs estilo Neon (`postgresql://...` o `postgres://...`).

---

## 3. Variables de Entorno (Producción / Contenedor)

En despliegue productivo (Docker, Render, Railway, Azure, Fly.io), configura las mismas claves usando doble guion bajo (`__`):

| Variable de entorno | Obligatoria | Descripción |
| --- | --- | --- |
| `ASPNETCORE_ENVIRONMENT` | Sí | `Development` en local; `Production` en despliegue. |
| `ConnectionStrings__DefaultConnection` | Sí | Cadena de conexión PostgreSQL/Neon (`EnableRetryOnFailure` activo para *cold starts*). |
| `Jwt__Key` | Sí | Clave simétrica HMAC-SHA256 de **mínimo 32 caracteres**. |
| `Jwt__Issuer` | No | Emisor JWT (por defecto `ColombiaTravel.Api`). |
| `Jwt__Audience` | No | Audiencia JWT (por defecto `ColombiaTravel.Client`). |
| `Jwt__AccessTokenMinutes` | No | Duración del access token en minutos (por defecto `60`). |
| `Jwt__RefreshTokenDays` | No | Duración del refresh token en días (por defecto `7`). |
| `Cors__Origins__0` *(y `__1`, ...)* | Recomendada | Orígenes HTTPS permitidos. En `Production`, el comodín `*` se descarta automáticamente por seguridad y el respaldo es `https://mafe-palacio.github.io`. |
| `Storage__ServiceUrl` | Opcional | Endpoint S3. Si está vacío, activa `LocalPhotoStorage` en `/uploads`. |
| `Storage__Region` | Opcional | Región del bucket (por defecto `us-east-2`). |
| `Storage__Bucket` | Opcional | Nombre del bucket privado. |
| `Storage__AccessKey` | Opcional | Llave de acceso S3. |
| `Storage__SecretKey` | Opcional | Llave secreta S3. |
| `Storage__UrlExpiryMinutes` | Opcional | Expiración de URLs prefirmadas en minutos (por defecto `60`). |

---

## 4. Ejecución Local

Desde `backend/ColombiaTravel.Api`:

```powershell
dotnet run
```

O indicando explícitamente los puertos de desarrollo (`launchSettings.json`):

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet run --no-launch-profile --urls "https://localhost:7080;http://localhost:5080"
```

- **Swagger UI:** `https://localhost:7080/swagger` (o `http://localhost:5080/swagger`).
  - Haz clic en **Authorize** y pega el JWT devuelto por `POST /api/auth/login` (sin escribir la palabra `Bearer`).
- **Health Check:** `GET http://localhost:5080/api/health`.

---

## 5. Base de Datos, Migraciones y Sembrado (`DbSeeder`)

Al arrancar la API (`Program.cs`):
1. Aplica automáticamente las migraciones pendientes de EF Core (`await db.Database.MigrateAsync()`) cuando usa base relacional PostgreSQL (o `EnsureCreatedAsync()` en el entorno de pruebas en memoria).
2. Ejecuta `DbSeeder.SeedAsync(...)` de forma **idempotente** leyendo `Data/Seed/`:
   - `departments.json`: **33 divisiones** (32 departamentos + Bogotá D.C.).
   - `municipalities.json`: **1.122 municipios** con código DIVIPOLA de 5 dígitos, coordenadas y `ThermalFloor` precalculado (`caliente`, `templado`, `frio`, `paramo`).
   - `milestones.json`: **13 hitos/sellos globales** del pasaporte.
   - `travel-tags.json`: **10 etiquetas oficiales** de estilo de viaje.

### Historial de migraciones existentes
1. `InitialCreate` — Tablas base (`Users`, `Departments`, `Municipalities`, `TripEntries`, `Expenses`, `TripPhotos`).
2. `AddClimateToTrips` — `ClimateFeeling` y `ClimateNotes` en `TripEntries`.
3. `AddSrsTripAndMunicipalityFields` — `ThermalFloor` en `Municipalities`; `EndDate`, `Accommodation`, `WeatherAvgTempC`, `WeatherCondition` y `UpdatedAt` en `TripEntries`.
4. `AddPhotoTitle` — `Title` en `TripPhotos`.
5. `AddPassportMilestonesAndStamps` — Tablas `PassportMilestones` y `UserPassportStamps`.
6. `AddTripTravelersCount` — `TravelersCount` (`1..99`, default `1`) en `TripEntries`.
7. `AddTripTagsAndCompanions` — `Companions` (`text[]`), `TravelTags` y `TripEntryTags`.

### Crear una nueva migración (solo cuando cambie `Entities.cs` o `AppDbContext.cs`)

```powershell
cd backend/ColombiaTravel.Api
dotnet ef migrations add NombreDeLaMigracion
dotnet ef database update
```

---

## 6. Arquitectura de Servicios y Seguridad

```mermaid
flowchart TB
  Req["Solicitud HTTP"] --> Ex["GlobalExceptionHandler\n(RFC 7807 ProblemDetails)"]
  Ex --> Log["Serilog Request Logging"]
  Log --> Cors["CORS estricto por entorno"]
  Cors --> RL["Rate Limiter\n(auth-strict: 10 req/min/IP -> 429)"]
  RL --> Auth["JWT Bearer Auth + [Authorize]"]
  Auth --> Ctrl["Controladores REST"]
  Ctrl --> DB["AppDbContext (PostgreSQL / Neon)"]
  Ctrl --> S3["IPhotoStorage\n(S3PhotoStorage / LocalPhotoStorage)"]
  Ctrl --> OM["WeatherService\n(HttpClient 3s + IMemoryCache)"]
  Ctrl --> MS["PassportMilestoneService\n(Evaluación de sellos globales)"]
```

- **Autenticación y privacidad:** contraseñas con **BCrypt**, tokens JWT firmados con HMAC-SHA256, *refresh tokens* rotativos guardados solo como **hash SHA-256** y aislamiento total de consultas por `CurrentUserId`.
- **Rate Limiting (`auth-strict`):** protege `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/account/change-password` y `DELETE /api/account` (10 intentos/minuto por IP). Al excederlo, responde `429 Too Many Requests` en formato `application/problem+json` con cabecera `Retry-After`.
- **Clima resiliente (`WeatherService`):** consulta Open-Meteo (`archive` y `forecast`) con timeout de **3 segundos** y caché en memoria; ante fallo o timeout nunca devuelve `500`, sino `200 OK` con `weather: null` preservando el `thermalFloor` del municipio.
- **Almacenamiento multimedia (`IPhotoStorage`):**
  - Límite máximo por archivo: **5 MB** (`413 Payload Too Large` si excede).
  - Formatos permitidos: `.jpg`, `.jpeg`, `.png`, `.webp`, `.heic`.
  - Con S3 privado guarda únicamente la llave en BD, emite URLs prefirmadas temporales y expone un proxy autenticado `GET /api/trips/{tripId}/photos/{photoId}/content` para que las exportaciones de PDF y Postal PNG funcionen sin bloqueos CORS.

---

## 7. Pruebas Automatizadas (`xUnit`)

La solución incluye el proyecto `backend/ColombiaTravel.Api.Tests` con 7 pruebas de integración críticas (`CP-01` a `CP-07`) que usan `CustomWebApplicationFactory` (EF Core InMemory + `FakePhotoStorage` + `FakeWeatherService`), sin tocar Neon ni S3.

```powershell
# Desde la raíz del repositorio
dotnet test backend/ColombiaTravel.sln

# Con detalle por caso de prueba
dotnet test backend/ColombiaTravel.sln --verbosity normal
```

Ver el detalle completo de casos de prueba en [../docs/PLAN_Y_MATRIZ_QA.md](../docs/PLAN_Y_MATRIZ_QA.md).

---

## 8. Contenedorización con Docker

Desde `pasaporte-viajes-colombia/backend`:

```powershell
docker build -t pasaporte-viajes-api .

docker run -p 8080:8080 `
  -e ConnectionStrings__DefaultConnection="postgresql://..." `
  -e Jwt__Key="UNA_CLAVE_SECRETA_DE_MINIMO_32_CARACTERES" `
  -e Cors__Origins__0="https://tu-dominio-frontend.com" `
  pasaporte-viajes-api
```

El `Dockerfile` utiliza compilación *multi-stage* sobre imágenes oficiales `.NET 10`, ejecuta como usuario no-root (`$APP_UID`), expone el puerto `8080` e incluye `HEALTHCHECK` contra `http://localhost:8080/api/health`.
