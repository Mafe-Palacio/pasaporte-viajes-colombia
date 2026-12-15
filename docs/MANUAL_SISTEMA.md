# Manual Técnico del Sistema — Pasaporte de Viajes Colombia

Documento de arquitectura interna, operación, despliegue y mantenimiento para desarrolladores y administradores del sistema **Bitácora de Viajes Colombia — *Pasaporte de Viajes***.

| Dato | Detalle |
| --- | --- |
| **Autora / Desarrolladora** | Maria Fernanda Palacio Agudelo |
| **Versión del manual** | 1.0 |
| **Fecha** | 9 de diciembre de 2026 |
| **Frontend** | React 19 · TypeScript 5.8 · Vite 6.2 · Tailwind CSS 4 · `vite-plugin-pwa` (Workbox) |
| **Backend** | ASP.NET Core `.NET 10.0` · Entity Framework Core · PostgreSQL (Neon) · `AWSSDK.S3` · Serilog |
| **Pruebas QA** | xUnit (`backend/ColombiaTravel.Api.Tests`) · Vitest (`src/tests/criticalClient.test.ts`) |

---

## 1. Arquitectura General del Sistema

La aplicación sigue una arquitectura cliente-servidor desacoplada con capacidades *offline-first* para borradores y caché de catálogo geográfico:

```mermaid
flowchart TB
  subgraph Browser["Cliente Web / PWA (React 19 + TypeScript)"]
    Router["Enrutamiento SPA (src/utils/routing.ts)\n/ · /departamento/:id · /municipio/:id · /recuerdos · /reportes · /perfil"]
    Views["Vistas UI\nAuthScreen · CountryExplorer · RegionalExplorer\nMunicipalityDetail · MemoriesWall · TravelReports · ProfilePassportPage"]
    Theme["Sistema de Tema y Acento\nThemeFloatingMenu + colorUtils.ts + CapsLockIndicator"]
    Services["Capa de Servicios Cliente\napi.ts · tripSync.ts · offlineDrafts.ts · photoOptimizer.ts · weather.ts"]
    Exports["Generadores en Cliente\nvisitPdfGenerator.ts (jsPDF)\nstoryCardGenerator.ts (Canvas 2D 1080x1920)\nExcel (xlsx)"]
    IDB[("IndexedDB\nBorradores offline por userId")]
    SW["Service Worker (Workbox)\nAssets + StaleWhileRevalidate /api/geo"]
  end

  subgraph Backend["API REST ASP.NET Core (.NET 10.0)"]
    Middleware["Pipeline HTTP\nGlobalExceptionHandler -> Serilog -> CORS -> RateLimiter -> JWT Auth"]
    Controllers["Controladores\nHealth · Auth · Account · Geo · Passport · Trips · Memories · Reports · Weather"]
    Domain["Servicios de Dominio\nTokenService · PassportMilestoneService · WeatherService · IPhotoStorage"]
    Data["EF Core AppDbContext + DbSeeder"]
  end

  Neon[("PostgreSQL (Neon)\n10 tablas relacionales")]
  S3[("Neon Object Storage (S3)\nBucket privado")]
  OpenMeteo["Open-Meteo API\n(Archive / Forecast)"]

  Router --> Views
  Views --> Theme
  Views --> Services
  Views --> Exports
  Services <--> IDB
  Browser -.-> SW
  Services -->|"HTTPS + Bearer JWT"| Middleware
  Middleware --> Controllers
  Controllers --> Domain
  Controllers --> Data
  Data --> Neon
  Domain -->|"Put/Get/Delete/PreSign"| S3
  Domain -->|"GET (timeout 3s + caché)"| OpenMeteo
```

---

## 2. Flujos Críticos del Sistema

### 2.1. Autenticación, Renovación de Sesión y Rate Limiting

```mermaid
sequenceDiagram
  autonumber
  actor U as Viajero
  participant FE as Frontend (api.ts)
  participant RL as RateLimiter (auth-strict)
  participant AC as AuthController
  participant DB as PostgreSQL (Neon)

  U->>FE: Ingresa correo y contraseña
  FE->>RL: POST /api/auth/login
  alt Más de 10 intentos/min desde la misma IP
    RL-->>FE: 429 Too Many Requests (application/problem+json + Retry-After)
    FE-->>U: Muestra mensaje de espera extraído de ProblemDetails.detail
  else Dentro del límite
    RL->>AC: Permite solicitud
    AC->>DB: Consulta ApplicationUser por Email
    AC->>AC: Verifica hash BCrypt + genera JWT (60m) y RefreshToken (7d)
    AC->>DB: Persiste RefreshTokenHash (SHA-256)
    AC-->>FE: 200 OK { token, refreshToken, user }
    FE->>FE: Guarda sesión en localStorage (pasaporte.session) y purga claves heredadas
  end

  Note over FE,AC: Cuando el Access Token expira (401 en cualquier petición)
  FE->>AC: POST /api/auth/refresh { refreshToken }
  AC->>DB: Valida hash SHA-256 y rota token
  AC-->>FE: 200 OK nuevo par { token, refreshToken }
  FE->>AC: Reintenta solicitud original transparentemente
```

### 2.2. Sincronización Optimista, Cola Offline en IndexedDB y Conflictos

```mermaid
sequenceDiagram
  autonumber
  participant UI as MunicipalityDetail / App
  participant Sync as tripSync.ts
  participant IDB as offlineDrafts.ts (IndexedDB)
  participant API as TripsController

  UI->>Sync: Edita visita (campos escalares / gastos / tags / compañeros)
  Sync->>IDB: Persiste borrador con userId y baseUpdatedAt
  Sync->>API: PUT /api/trips/{id} (con debounce y reintentos)
  alt Con conexión y respuesta 200 OK
    API-->>Sync: Visita actualizada con nuevo UpdatedAt
    Sync->>IDB: Elimina borrador pendiente del userId
  else Sin conexión o error de red
    Sync-->>UI: ConnectionBanner informa "Cambios guardados localmente"
    Note over IDB: Sobrevive a recargas de página o cierre de la PWA
  end

  Note over UI,API: Al reconectar / recargar sesión
  Sync->>API: GET /api/trips
  Sync->>IDB: rehydrateDraftsWithServer(userId, serverTrips)
  alt server.updatedAt > draft.baseUpdatedAt
    Sync-->>UI: Reporta conflicto sin sobrescribir ni perder el borrador local
  else Sin conflicto
    Sync->>API: Reenvía borradores pendientes en cola
  end
```

### 2.3. Flujo Multimedia: Optimización WebP, S3 Privado y Exportaciones (PDF / Historia PNG)

```mermaid
flowchart LR
  Input["Foto seleccionada\n(JPG/PNG/WebP/HEIC)"] --> Opt["photoOptimizer.ts\nValida MIME/peso, redimensiona\ny convierte a WebP sin EXIF"]
  Opt -->|"multipart/form-data <= 5 MB"| Up["POST /api/trips/{id}/photos"]
  Up --> S3[("S3 Privado\n(guarda solo key en BD)")]
  S3 -->|"Lectura galería"| PreSign["URL Prefirmada (60 min)"]
  S3 -->|"Exportar PDF / Historia PNG\n(fallback si S3 sin CORS)"| Proxy["GET /api/trips/{tripId}/photos/{photoId}/content\n([Authorize], stream directo)"]
  Proxy --> Exports["visitPdfGenerator.ts (jsPDF)\nstoryCardGenerator.ts (Canvas 2D 1080x1920)"]
```

---

## 3. Inventario de Módulos

### 3.1. Frontend (`src/`)

| Carpeta / Archivo | Responsabilidad principal |
| --- | --- |
| `src/App.tsx` | Estado global de sesión, carga de geografía y visitas, detección de conectividad (`GET /api/health`), evaluación de sellos no vistos, enrutamiento SPA, `ConnectionBanner`, `ThemeFloatingMenu` y `CapsLockIndicator`. |
| `src/components/AuthScreen.tsx` | Pantalla de acceso y registro con metáfora de pasaporte físico colombiano 3D abierto, sincronizado con Modo Claro/Oscuro e indicador contextual de Bloq Mayús. |
| `src/components/AppNavbar.tsx` | Barra superior fija y navegación móvil inferior (`Explorar`, `Recuerdos`, `Reportes`, `Mi Pasaporte`), nombre del viajero sincronizado con `Users.Name` y botón de instalación PWA. |
| `src/components/CountryExplorer.tsx` y `ColombiaInteractiveSvgMap.tsx` | Mapa nacional SVG de 33 divisiones con pan/zoom táctil y de escritorio (`1x–5x`), vista `[ Mapa \| Cuadrícula ]`, panel lateral homologado y botón de Ruleta. |
| `src/components/RegionalExplorer.tsx` | Mapa departamental interactivo con Leaflet, marcadores dinámicos de municipios visitados/hogar/pendientes y vista de cuadrícula fotográfica. |
| `src/components/MunicipalityDetail.tsx` y `src/components/municipality/*` | Detalle municipal: estado limpio `"Estás en casa"`, creación de visitas, franja multivisita, 5 pestañas (`VisitSummaryBento`, `VisitExpensesTab`, `VisitExperienceTab`, `VisitRouteWeatherTab`, `VisitPhotosTab`), `DatePickerField` híbrido, `TravelersCountSelector`, `TripTagsAndCompanionsEditor`, PDF directo e Historia PNG. |
| `src/components/MemoriesWall.tsx` | Muro de recuerdos agrupado por visita en 1 fila de hasta 4 fotos con botón `+N`, modal de galería completa y Lightbox con título y descripción. |
| `src/components/TravelReports.tsx` y `PassportStampsSheet.tsx` | Consolidado financiero, avance territorial por departamento, hoja de sellos globales del pasaporte (`P-04`) y exportación a Excel (`.xlsx`). |
| `src/pages/ProfilePassportPage.tsx` | Vista **Mi Pasaporte** (`/perfil`): hoja de datos personales editable (`PUT /api/account/profile`), descarga de respaldo completo (`GET /api/account/export`), cambio de contraseña y eliminación definitiva de cuenta. |
| `src/services/*` | `api.ts` (cliente HTTP + refresh 401 + `readError` RFC 7807), `tripSync.ts` (sincronización optimista), `offlineDrafts.ts` (IndexedDB por `userId`), `photoOptimizer.ts` (WebP cliente), `weather.ts` (consumo proxy clima). |
| `src/utils/*` | `colorUtils.ts` (paleta y contraste WCAG dinámico), `visitPdfGenerator.ts` (`jsPDF`), `storyCardGenerator.ts` (Canvas 2D `1080×1920`), `expenseCategories.ts`, `colombiaGeo.ts`, `routing.ts`. |
| `src/hooks/*` | `useCapsLock.ts`, `usePwaInstall.ts`, `useTripWeather.ts`, `useMunicipalityImage.ts`. |

### 3.2. Backend (`backend/ColombiaTravel.Api/`)

| Carpeta / Archivo | Responsabilidad principal |
| --- | --- |
| `Program.cs` | Registro de Serilog, EF Core Npgsql (`EnableRetryOnFailure`), JWT Bearer, `ProblemDetails`, `GlobalExceptionHandler`, Rate Limiter (`auth-strict`), `HttpClient` Open-Meteo (3 s), `IPhotoStorage` (S3/Local), CORS estricto, Swagger y migración/seed al iniciar. |
| `Controllers/` | 9 controladores REST: `HealthController`, `AuthController`, `AccountController`, `GeoController`, `PassportController`, `TripsController`, `MemoriesController`, `ReportsController`, `WeatherController`. |
| `Models/Entities.cs` y `Data/AppDbContext.cs` | Modelo relacional de 10 tablas, índices, cascadas y consulta proyectada `GetDepartmentsForUserAsync`. |
| `Data/DbSeeder.cs` y `Data/Seed/*.json` | Sembrado idempotente de 33 departamentos, 1.122 municipios (con `ThermalFloor`), 13 hitos del pasaporte y 10 etiquetas de viaje. |
| `Services/` | `TokenService`, `PassportMilestoneService`, `WeatherService`, `S3PhotoStorage`, `LocalPhotoStorage`, `GlobalExceptionHandler`, `ConnectionStringHelper`. |

---

## 4. Estrategia PWA y Caché (`vite.config.ts`)

`vite-plugin-pwa` (Workbox) genera automáticamente `dist/manifest.webmanifest` y `dist/sw.js` con `registerType: 'autoUpdate'`:
- **Precaché de aplicación:** bundle JS/CSS/HTML, fuentes e íconos (`maximumFileSizeToCacheInBytes: 5 MB`).
- **Autenticación (`/api/auth/*`):** estrategia **`NetworkOnly`** (nunca se cachean credenciales ni tokens).
- **Catálogo geográfico (`GET /api/geo/*`):** estrategia **`StaleWhileRevalidate`** con caché `pasaporte-geo-catalog-v1` (hasta 64 entradas, expiración 7 días).
- **Navegación SPA:** `navigateFallbackDenylist: [/^\/api\//]` para que las rutas de la API no caigan en el `index.html`.
- **Almacenamiento en navegador:**
  - `localStorage`: únicamente sesión (`pasaporte.session`), tema (`theme-mode`, `theme-accent-preset`, `theme-accent-color`), caché ligero de nombre visible aislado por `userId` (`passport_display_name_${userId}`) y sugerencias locales de compañeros aisladas por `userId`.
  - `IndexedDB`: cola persistente de borradores offline aislada por `userId` (se limpia al cerrar sesión con `clearAllUserDrafts()`).

---

## 5. Despliegue y Operación

### 5.1. Frontend — GitHub Pages (`.github/workflows/deploy-pages.yml`)
Cada `push` a la rama `main` ejecuta automáticamente:
1. `npm install` (Node 20).
2. `npm run build` inyectando `VITE_API_URL` (variable del repositorio en GitHub Settings → Variables) y `VITE_BASE=/<nombre-repo>/`.
3. Copia `dist/index.html` a `dist/404.html` para soportar rutas SPA directas.
4. Publica el directorio `dist/` en **GitHub Pages**.

### 5.2. Backend — Contenedor Docker (`backend/Dockerfile`)
- Imagen multi-stage `mcr.microsoft.com/dotnet/sdk:10.0` → `mcr.microsoft.com/dotnet/aspnet:10.0`.
- Ejecuta como usuario no-root (`$APP_UID`) en el puerto `8080`.
- `HEALTHCHECK` cada 30 s contra `http://localhost:8080/api/health`.
- Compatible con plataformas como **Render**, **Railway**, **Fly.io** o **Azure Container Apps**.
- En `Production`, `appsettings.Production.json` restringe `Cors:Origins` al dominio oficial (`https://mafe-palacio.github.io`) y `Program.cs` descarta automáticamente cualquier origen `*`.

### 5.3. Monitoreo y Logs
- **Disponibilidad:** monitorear `GET /api/health` con un servicio externo (ej. UptimeRobot cada 5 minutos) que además reduce los despertares en frío del backend.
- **Logs estructurados (Serilog):** salida por consola con marca de tiempo, nivel, origen y `traceId`; las consultas a `/api/health` se registran en nivel `Debug` para no generar ruido en producción, mientras que errores `5xx` se registran en `Error` junto al `traceId` devuelto en `ProblemDetails`.

---

## 6. Guía de Resolución de Problemas (*Troubleshooting*)

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Error al arrancar backend: `Falta la cadena de conexión 'ConnectionStrings:DefaultConnection'` | No se configuraron los secretos locales de usuario o variables de entorno. | Ejecutar `dotnet user-secrets set "ConnectionStrings:DefaultConnection" "..."` en `backend/ColombiaTravel.Api` (ver [backend/README.md](../backend/README.md)). |
| Demora de 3–6 s en la primera petición tras inactividad | Despertar en frío (*cold start*) de PostgreSQL Neon. | Comportamiento esperado; `EnableRetryOnFailure` reintenta automáticamente hasta 5 veces. |
| Frontend muestra banner de desconexión en local | Backend detenido o `VITE_API_URL` incorrecta en `.env.local`. | Verificar que la API esté corriendo en `http://localhost:5080` y que `.env.local` contenga `VITE_API_URL=http://localhost:5080`. |
| Bloqueo CORS en navegador al conectar desde otro dominio | El dominio del frontend no está incluido en `Cors:Origins`. | Agregar el origen exacto (sin barra final) en `Cors__Origins__0` / `appsettings.Production.json`. |
| Respuesta `429 Too Many Requests` en login o cambio de clave | Se superaron 10 intentos en 1 minuto desde la misma IP (`auth-strict`). | Esperar los segundos indicados en la cabecera `Retry-After` / mensaje `detail`. |
| Error `EBUSY` de Vite en Windows al compilar el backend | Vite vigilando archivos en `backend/bin` u `obj`. | Ya mitigado en `vite.config.ts` mediante `server.watch.ignored: ['**/backend/**']`. |
| Clima histórico aparece vacío sin error | Open-Meteo excedió el timeout de 3 s o fecha sin registro. | Comportamiento resiliente intencional (`RNF-06`); el piso térmico se mantiene visible y se puede guardar la visita normalmente. |
