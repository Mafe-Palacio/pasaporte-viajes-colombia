# Pasaporte de Viajes Colombia — Bitácora Territorial

> **Desarrollado por:** Maria Fernanda Palacio Agudelo

Aplicación web progresiva (**PWA**) de diario de viajes por los **32 departamentos + Bogotá D.C.** y los **1.122 municipios** de Colombia (catálogo oficial DIVIPOLA). Combina cartografía interactiva, registro multivisita, control financiero en pesos colombianos (COP), clima histórico automático, muro de recuerdos fotográficos, sellos de avance y exportación directa a **PDF**, **Postal 9:16 (PNG)** y **Excel (`.xlsx`)**.

---

## Arquitectura de Alto Nivel

```mermaid
flowchart LR
  subgraph Client["Frontend PWA — React 19 + TypeScript + Vite 6 + Tailwind 4"]
    UI["Explorador · Detalle Municipal · Muro · Reportes · Mi Pasaporte"]
    Sync["TripSync + Cola Offline (IndexedDB)"]
    SW["Service Worker (vite-plugin-pwa / Workbox)"]
    Exports["Exportadores: jsPDF · Canvas 2D (1080x1920) · SheetJS (.xlsx)"]
  end

  subgraph Api["Backend API REST — ASP.NET Core (.NET 10.0)"]
    Ctrl["9 Controladores REST + Swagger/OpenAPI"]
    Sec["JWT + Refresh Token (SHA-256) · BCrypt · Rate Limit · CORS · ProblemDetails"]
    Srv["WeatherService · PassportMilestoneService · IPhotoStorage · Serilog"]
  end

  DB[("PostgreSQL (Neon)\n10 tablas · EF Core")]
  S3[("Neon Object Storage (S3)\nBucket privado + URLs prefirmadas")]
  OM["Open-Meteo API\n(Clima histórico / pronóstico)"]

  UI --> Sync
  UI --> Exports
  UI -.-> SW
  Sync -->|"HTTPS + Bearer JWT"| Ctrl
  Ctrl --> Sec
  Ctrl --> Srv
  Srv --> DB
  Srv -->|"Put / Get / Delete / PreSignedURL"| S3
  Srv -->|"Timeout 3 s + Caché"| OM
```

---

## Características Principales

- **Exploración geográfica interactiva:** mapa nacional SVG con pan/zoom táctil (`1x–5x`), mapa departamental interactivo (Leaflet) con marcadores dinámicos, vista de **Cuadrícula fotográfica**, buscador en tiempo real, filtros (`Todos`, `Visitados`, `Pendientes`) y **Ruleta** (*¿A dónde ir hoy?*).
- **Residencia (`Casa`) y multivisita:** marca tu municipio hogar con sello de residencia o registra múltiples visitas por destino con fechas (calendario o teclado), cantidad de viajeros, compañeros de viaje, etiquetas y hospedaje.
- **Clima histórico y ruta:** consulta automática de temperatura y condición histórica mediante Open-Meteo (proxy backend resiliente), piso térmico precalculado en los 1.122 municipios, transporte, peajes y estado de la vía.
- **Finanzas y reportes:** registro de gastos por categoría fija o personalizada, promedio por persona, consolidado general por departamento y categoría, **Sellos del Pasaporte** y exportación a **Excel (`.xlsx`)**.
- **Recuerdos y exportaciones directas:** subida optimizada a **WebP** en el cliente (límite 5 MB), galería y **Muro de Recuerdos** en una fila con botón `+N`, informe **PDF** directo (`jsPDF`) y **Postal para Historia 9:16** (`1080×1920` PNG vía Canvas 2D).
- **Mi Pasaporte y privacidad:** edición de nombre, descarga de copia de seguridad completa, cambio de contraseña y eliminación definitiva de cuenta.
- **Personalización y PWA offline:** Modo Claro editorial (beige/crema) y Modo Oscuro (Atlas Nocturno) sincronizados globalmente, color de acento personalizable, indicador de **Bloq Mayús**, instalación en móvil/escritorio y cola de borradores **offline en IndexedDB**.

---

## Stack Tecnológico

| Capa | Tecnologías principales |
| --- | --- |
| **Frontend** | React 19, TypeScript 5.8, Vite 6.2, Tailwind CSS 4, Lucide React, Motion, Leaflet, `jsPDF`, `xlsx` (SheetJS), `vite-plugin-pwa` (Workbox), IndexedDB |
| **Backend** | C# / ASP.NET Core `.NET 10.0`, Entity Framework Core + Npgsql, `BCrypt.Net-Next`, JWT Bearer + Refresh Tokens SHA-256, `AWSSDK.S3`, Serilog, Swashbuckle (Swagger) |
| **Datos y nube** | PostgreSQL administrado en **Neon**, Neon Object Storage (compatible con S3), Open-Meteo API |
| **Calidad (QA)** | xUnit + `WebApplicationFactory` + EF Core InMemory (backend) · Vitest + `jsdom` + `fake-indexeddb` (frontend) |

---

## Estructura del Repositorio

```text
pasaporte-viajes-colombia/
├── backend/
│   ├── ColombiaTravel.Api/          # API REST .NET 10 (Controladores, Modelos, Migraciones, Seed DIVIPOLA)
│   ├── ColombiaTravel.Api.Tests/    # Suite de integración xUnit (CP-01 a CP-07, 100 % en memoria)
│   ├── ColombiaTravel.sln           # Solución .NET 10
│   ├── Dockerfile                   # Imagen multi-stage .NET 10 para producción
│   └── README.md                    # Manual técnico detallado del backend
├── docs/
│   ├── DOCUMENTACION_PROYECTO.md    # Especificación SRS completa sincronizada con el código (+ .docx)
│   ├── GUIA_ESTILOS_UI_UX.md        # Sistema de diseño, paleta, tipografía y componentes (+ .docx)
│   ├── MANUAL_SISTEMA.md            # Manual técnico de arquitectura, operación y despliegue (+ .docx)
│   ├── MANUAL_USUARIO.md            # Guía práctica para viajeros sin tecnicismos (+ .docx)
│   └── PLAN_Y_MATRIZ_QA.md          # Plan de pruebas, comandos QA y matriz de trazabilidad (+ .docx)
├── public/                          # Íconos PWA y recursos estáticos
├── src/
│   ├── components/                  # Vistas principales, mapas, pestañas de visita, temas y sellos
│   ├── data/                        # Polígonos SVG y catálogo geográfico cliente
│   ├── hooks/                       # useCapsLock, usePwaInstall, useTripWeather, useMunicipalityImage
│   ├── pages/                       # ProfilePassportPage (Mi Pasaporte)
│   ├── services/                    # api.ts, tripSync.ts, offlineDrafts.ts, photoOptimizer.ts, weather.ts
│   ├── tests/                       # Suite unitaria Vitest (CP-08 a CP-11)
│   └── utils/                       # colorUtils.ts, visitPdfGenerator.ts, storyCardGenerator.ts, routing.ts
├── package.json
├── vercel.json                      # Rewrites SPA para despliegue del frontend en Vercel
├── vite.config.ts
└── vitest.config.ts
```

---

## Inicio Rápido (Entorno Local)

### Requisitos previos
- **Node.js 20+** y `npm`
- **.NET 10 SDK** (`dotnet --version`)
- Base de datos **PostgreSQL** (recomendado: instancia gratuita en [Neon](https://neon.tech))

### 1. Configurar y levantar el Backend (`.NET 10`)

Desde `backend/ColombiaTravel.Api`:

```powershell
cd backend/ColombiaTravel.Api

# Configurar secretos locales (no se suben a Git)
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=...;Database=...;Username=...;Password=...;SSL Mode=Require"
dotnet user-secrets set "Jwt:Key" "UNA_CLAVE_SECRETA_ALEATORIA_DE_MINIMO_32_CARACTERES"

# Ejecutar la API (aplica migraciones y siembra DIVIPOLA automáticamente)
dotnet run
```

La API quedará disponible en:
- **HTTP:** `http://localhost:5080`
- **HTTPS:** `https://localhost:7080`
- **Swagger UI:** `https://localhost:7080/swagger`

> Para configurar almacenamiento S3, CORS, Docker o detalles de migraciones, consulta [backend/README.md](./backend/README.md).

### 2. Configurar y levantar el Frontend (React + Vite)

Desde la raíz del proyecto (`pasaporte-viajes-colombia/`):

```powershell
npm install
```

Crea el archivo `.env.local` en la raíz (ignorado por Git) apuntando a tu API local:

```env
VITE_API_URL=http://localhost:5080
```

Inicia el servidor de desarrollo:

```powershell
npm run dev
```

Abre en el navegador: `http://localhost:3000` (o `http://127.0.0.1:3000`).

---

## Comandos Útiles y Pruebas Automatizadas

| Acción | Comando |
| --- | --- |
| Ejecutar pruebas de integración Backend (en memoria) | `dotnet test backend/ColombiaTravel.sln` |
| Ejecutar pruebas unitarias Frontend (Vitest) | `npm test` |
| Pruebas Frontend en modo observador | `npm run test:watch` |
| Verificación de tipos TypeScript | `npx tsc --noEmit` |
| Compilación de producción + PWA | `npm run build` |
| Compilar solución Backend | `dotnet build backend/ColombiaTravel.sln` |

> Las pruebas automatizadas (`dotnet test` y `npm test`) operan 100 % aisladas en memoria y **no modifican** la base de datos de Neon ni AWS S3.

---

## Documentación del Proyecto

| Documento | Propósito |
| --- | --- |
| [docs/DOCUMENTACION_PROYECTO.md](./docs/DOCUMENTACION_PROYECTO.md) | Especificación de Requerimientos (SRS), arquitectura real, MER completo, diccionario de datos, contratos REST y matriz de trazabilidad *(incluye versión `.docx` en `docs/`)*. |
| [backend/README.md](./backend/README.md) | Manual técnico del backend `.NET 10`: secretos, variables de entorno, migraciones, S3, seguridad y Docker. |
| [docs/MANUAL_SISTEMA.md](./docs/MANUAL_SISTEMA.md) | Manual técnico del sistema: flujos internos, sincronización offline, operación, despliegue y resolución de problemas. |
| [docs/MANUAL_USUARIO.md](./docs/MANUAL_USUARIO.md) | Manual de usuario en lenguaje claro y cercano para explorar Colombia y llevar la bitácora sin tecnicismos. |
| [docs/GUIA_ESTILOS_UI_UX.md](./docs/GUIA_ESTILOS_UI_UX.md) | Guía de estilos UI/UX y sistema de diseño editorial (paleta, Modo Claro/Oscuro, tipografía, sellos y componentes). |
| [docs/PLAN_Y_MATRIZ_QA.md](./docs/PLAN_Y_MATRIZ_QA.md) | Plan de pruebas QA, catálogo de casos `CP-01`–`CP-13` y matriz de cobertura verificada. |
