# Documentación de Ingeniería de Software — Especificación de Requerimientos (SRS)

## Bitácora de Viajes Colombia — *Pasaporte de Viajes*

Especificación técnica y funcional 100 % sincronizada con el estado real del repositorio (frontend React 19 / TypeScript / Tailwind CSS 4 + PWA + IndexedDB y backend ASP.NET Core `.NET 10.0` + PostgreSQL/Neon + S3 + Serilog + xUnit/Vitest).

| Dato | Detalle |
| --- | --- |
| **Autor original** | Wiver Geiverk Calderón Rueda |
| **Fecha de elaboración original** | 2 de diciembre de 2026 |
| **Última auditoría y actualización** | 9 de diciembre de 2026 |
| **Versión del documento** | **1.4** (cierre completo SRS, diagramas actualizados y paquete documental integral) |
| **Stack tecnológico** | React 19, TypeScript 5.8, Vite 6.2, Tailwind CSS 4, Leaflet, `jsPDF`, Canvas 2D, `xlsx`, `vite-plugin-pwa` (Workbox), IndexedDB, Vitest; C# con ASP.NET Core (`.NET 10.0`), EF Core, PostgreSQL (Neon), Neon Object Storage compatible con S3 (`AWSSDK.S3`), Serilog, xUnit |
| **Ubicación** | Medellín, Antioquia, Colombia |

> **Paquete documental completo del repositorio:**
> - [README.md](./README.md) — Inicio rápido e índice general del proyecto.
> - [backend/README.md](./backend/README.md) — Manual técnico del backend `.NET 10`, secretos, migraciones y Docker.
> - [docs/MANUAL_SISTEMA.md](./docs/MANUAL_SISTEMA.md) — Manual técnico de arquitectura interna, operación y resolución de problemas.
> - [docs/MANUAL_USUARIO.md](./docs/MANUAL_USUARIO.md) — Manual de usuario para viajeros (lenguaje cercano, sin tecnicismos).
> - [docs/GUIA_ESTILOS_UI_UX.md](./docs/GUIA_ESTILOS_UI_UX.md) — Guía de estilos UI/UX y sistema de diseño editorial.
> - [docs/PLAN_Y_MATRIZ_QA.md](./docs/PLAN_Y_MATRIZ_QA.md) — Plan de pruebas QA (`CP-01`–`CP-13`) y matriz de cobertura verificada.

---

## Historial de versiones

| Versión | Fecha | Descripción |
| --- | --- | --- |
| 1.0 | 2 de diciembre de 2026 | Versión inicial de la especificación. |
| 1.1 | 2 de diciembre de 2026 | Revisión de consistencia de diagramas; incorporación del módulo de reportes, aviso de conexión, decisiones abiertas y análisis de mejoras (sección 12). |
| 1.2 | 6 de diciembre de 2026 | Auditoría integral código vs. documentación: rediseño UI/UX editorial, Modo Claro/Oscuro sincronizado, pan/zoom táctil del mapa nacional, cuadrícula fotográfica, Muro de Recuerdos en 1 fila con botón `+N`, estado limpio `"Estás en casa"`, PWA (`vite-plugin-pwa`) y cierre de decisiones D-01..D-09. |
| 1.3 | 9 de diciembre de 2026 | Cierre de brechas SRS (`#1`–`#8`), propuestas `P-04`/`P-10`/`P-12`, clima histórico vía backend, `ThermalFloor` en 1.122 municipios, cola offline IndexedDB, WebP cliente y límite 5 MB, endurecimiento backend (`auth-strict`, CORS estricto, `ProblemDetails`, paginación, Serilog, `Dockerfile`), PDF directo (`jsPDF`), Historia PNG Canvas 2D (`1080×1920`) con proxy CORS, Bloq Mayús y suite QA automatizada (`dotnet test` + `npm test`). |
| **1.4** | **9 de diciembre de 2026** | **Sincronización integral de diagramas y entregables de cierre (`#9`):** actualización completa de secciones 3–13, arquitectura Mermaid real (9 controladores, IndexedDB, Open-Meteo vía backend, proxy S3), diagrama de secuencia de sincronización/offline, MER real completo de **10 tablas** (incluyendo `TravelTag`, `TripEntryTag`, `PassportMilestone`, `UserPassportStamp` y todos los campos actuales), contrato REST de **36 endpoints** y creación de `README.md`, `backend/README.md`, `docs/MANUAL_SISTEMA.md`, `docs/MANUAL_USUARIO.md` y `docs/GUIA_ESTILOS_UI_UX.md`. |

---

## 1. Introducción

### 1.1. Alcance
**Bitácora de Viajes Colombia (Pasaporte de Viajes)** es una aplicación web responsiva e instalable (**PWA**) enfocada en el turismo nacional y la memoria viajera personal y familiar. Permite a cada viajero registrarse, mantener su bitácora privada y documentar, visualizar y analizar sus recorridos por los **32 departamentos + Bogotá D.C.** y los **1.122 municipios** de Colombia.

El alcance implementado comprende:
- **Acceso, privacidad y seguridad:** registro (`201 Created`), inicio/cierre de sesión, renovación automática con *refresh tokens* rotativos (SHA-256), aislamiento estricto por usuario, BCrypt, rate limiting (`auth-strict`), contrato RFC 7807 `ProblemDetails`, CORS estricto en producción e indicador de **Bloq Mayús**.
- **Exploración geográfica interactiva:** mapa nacional SVG con pan/zoom táctil y de escritorio (`1x–5x`), mapa departamental Leaflet con marcadores dinámicos y vista de cuadrícula fotográfica, buscador en tiempo real, filtros (`Todos`, `Visitados`, `Pendientes`), indicadores de avance territorial y **Ruleta** (*¿A dónde ir hoy?*).
- **Gestión multivisita y residencia (`Casa`):** registro de una o varias visitas por municipio con rango de fechas (`TripDate`–`EndDate`) mediante selector híbrido calendario/teclado, cantidad de viajeros (`TravelersCount`), compañeros (`Companions`), etiquetas de viaje (`TravelTags`), hospedaje (`Accommodation`), transporte, clima histórico vía backend (Open-Meteo) y piso térmico precalculado (`ThermalFloor`), gastronomía, anécdotas y recomendaciones; además de vista limpia `"Estás en casa"` para el municipio hogar.
- **Finanzas, Reportes y Sellos Globales (`P-04`):** gastos por categoría fija o personalizada con promedio por persona, consolidado general, avance departamental, hoja coleccionable de **13 hitos/sellos globales** y exportación a **Excel (`.xlsx`)**.
- **Galería, Muro de Recuerdos y Exportaciones Directas:** compresión automática a **WebP** en cliente (eliminando EXIF, límite 5 MB), muro fotográfico en 1 fila con `+N` y galería modal, descarga directa de informe **PDF** (`jsPDF`) y **Postal para Historia 9:16** (`1080×1920` PNG vía Canvas 2D con proxy autenticado S3).
- **Mi Pasaporte (`P-10`):** edición de nombre sincronizada con BD, descarga de copia de seguridad completa, cambio de contraseña y eliminación definitiva de cuenta con lenguaje claro y sin tecnicismos.
- **PWA instalable y resiliencia offline:** Service Worker (Workbox) + cola persistente de borradores en **IndexedDB** aislada por `userId` con detección de conflictos (`updatedAt` vs. `baseUpdatedAt`).

### 1.2. Objetivo General
Desarrollar una plataforma digital centralizada que permita a los usuarios documentar, organizar y conservar la trazabilidad completa de sus viajes por Colombia, consolidando métricas financieras, rutas, condiciones climáticas, experiencias gastronómicas y memorias fotográficas por departamento y municipio.

### 1.3. Objetivos Específicos
1. **OE-1:** Diseñar una interfaz intuitiva con estética editorial de pasaporte físico, vista de mapa interactivo y cuadrícula fotográfica para el seguimiento del avance territorial.
2. **OE-2:** Implementar un módulo multivisita por municipio que capture variables cuantitativas (fechas, viajeros, gastos, clima histórico y percibido, transporte, peajes) y cualitativas (hospedaje, etiquetas, compañeros, anécdotas, gastronomía, recomendaciones), diferenciando el municipio de residencia (`Casa`).
3. **OE-3:** Consolidar la gestión financiera del viaje mediante el desglose y categorización de costos con visualizaciones sintéticas y cálculo por persona.
4. **OE-4:** Desarrollar una galería fotográfica interactiva optimizada (WebP + S3 privado) y un Muro de Recuerdos agrupado por visita para preservar el valor emocional del viaje.
5. **OE-5:** Integrar servicios meteorológicos externos (Open-Meteo) vía proxy backend resiliente para consultar automáticamente el clima histórico según fecha y coordenadas, junto con el piso térmico precalculado.
6. **OE-6:** Ofrecer una zona de reportes con gasto consolidado, avance territorial por departamento, sellos globales de pasaporte y exportaciones directas (Excel, PDF e Historia PNG).

### 1.4. Convenciones de Estado
- **Implementado:** existe en el repositorio, compila, opera de extremo a extremo y está verificado.
- **Pendiente:** propuesta opcional futura fuera del alcance crítico cerrado.
- **Resuelto (decisión):** decisión técnica (`D-01`..`D-09`) zanjada y materializada en código.

---

## 2. Información del Dominio del Problema

### 2.1. Contexto
El turismo interno y familiar carece de una herramienta dedicada que combine cartografía territorial de Colombia, memoria fotográfica y control financiero real de cada viaje. Los recuerdos y gastos suelen quedar dispersos entre galerías del celular, notas sueltas y chats, perdiendo trazabilidad sobre qué municipios se han visitado y cómo fue cada experiencia.

### 2.2. Glosario de Términos
- **Bitácora / Pasaporte de viaje:** registro cronológico de experiencias, finanzas, sellos y fotografías del viajero en Colombia.
- **Visita / Viaje (`TripEntry`):** instancia individual de permanencia o exploración en un municipio con fecha de inicio y regreso opcional.
- **Municipio visitado / pendiente:** un municipio se considera visitado si el usuario tiene al menos una visita registrada allí o si lo marcó como `Casa`; de lo contrario es pendiente.
- **Casa (`HomeMunicipalityId`):** municipio de residencia del usuario, con sello circular de residencia y vista limpia sin pestañas de visita turística.
- **DIVIPOLA:** codificación oficial del DANE (2 dígitos departamento, 5 dígitos municipio; 33 divisiones y 1.122 municipios).
- **Piso térmico (`ThermalFloor`):** clasificación climática por altitud precalculada (`caliente` < 1.000 m, `templado` 1.000–2.000 m, `frio` 2.000–3.000 m, `paramo` > 3.000 m).
- **Control segmentado:** selector flotante tipo píldora `[ Mapa | Cuadrícula ]` ubicado en `top-4 left-4` del área cartográfica.
- **JWT + Refresh Token:** esquema de autenticación con *access token* (60 min) y *refresh token* rotativo (7 días, almacenado como hash SHA-256).

---

## 3. Estado Actual del Desarrollo y Backlog Técnico

### 3.1. Definiciones Tecnológicas Confirmadas (Verificadas en Código)
- **Backend (`backend/ColombiaTravel.Api`):**
  - C# con ASP.NET Core sobre **`.NET 10.0`** y Entity Framework Core (`Npgsql.EntityFrameworkCore.PostgreSQL 10.0.*`).
  - Seguridad y endurecimiento: `BCrypt.Net-Next 4.0.3`, `Microsoft.AspNetCore.Authentication.JwtBearer 10.0.*`, Rate Limiting nativo (`auth-strict`: 10 req/min/IP → `429` RFC 7807 `ProblemDetails` + `Retry-After`), `GlobalExceptionHandler`, CORS estricto en producción y logging estructurado con **`Serilog.AspNetCore 11.0.1`**.
  - Almacenamiento multimedia: abstracción `IPhotoStorage` con **`S3PhotoStorage`** (`AWSSDK.S3 4.*`, bucket privado Neon Object Storage, URLs prefirmadas de 60 min + stream autenticado `OpenReadAsync` para proxy `/content`) y respaldo automático **`LocalPhotoStorage`** (`/uploads`). Límite estricto de **5 MB** (`413 Payload Too Large`).
  - Servicios de dominio: `WeatherService` (proxy Open-Meteo con timeout 3 s y `IMemoryCache`), `PassportMilestoneService` (evaluación de hitos/sellos globales) y `TokenService`.
  - Documentación y pruebas: `Swashbuckle.AspNetCore 6.*` (Swagger/OpenAPI Bearer) y proyecto de pruebas **`backend/ColombiaTravel.Api.Tests`** (`xUnit 2.9.3` + `WebApplicationFactory` + `EF Core InMemory`).
  - Sembrado inicial idempotente (`DbSeeder.cs`): `departments.json` (33), `municipalities.json` (1.122 con `ThermalFloor`), `milestones.json` (13 sellos) y `travel-tags.json` (10 etiquetas).
- **Base de datos:** PostgreSQL administrado en **Neon** con `EnableRetryOnFailure` y **7 migraciones** automáticas en el arranque (`InitialCreate`, `AddClimateToTrips`, `AddSrsTripAndMunicipalityFields`, `AddPhotoTitle`, `AddPassportMilestonesAndStamps`, `AddTripTravelersCount`, `AddTripTagsAndCompanions`).
- **Frontend (`src/`):**
  - SPA en **React 19**, **TypeScript 5.8**, **Vite 6.2**, **Tailwind CSS 4**, **Lucide React**, **Motion**, **Leaflet**, **`jsPDF 4.2`** (informe PDF multipágina directo), **HTML5 Canvas 2D** (`1080×1920` Postal Historia PNG), **`xlsx`** (Excel de reportes) y **`vite-plugin-pwa 2.0` + Workbox**.
  - Resiliencia y optimización cliente: cola offline persistente en **IndexedDB** (`offlineDrafts.ts`), sincronización optimista con detección de conflictos (`tripSync.ts`), optimización/redimensionado **WebP** sin EXIF (`photoOptimizer.ts`), selector híbrido de fechas (`DatePickerField.tsx`), indicador **Bloq Mayús** (`useCapsLock.ts` + `CapsLockIndicator.tsx`) y pruebas unitarias con **Vitest + `jsdom` + `fake-indexeddb`**.

### 3.2. Backlog de Funcionalidades: Estado Actual Sincronizado

| Funcionalidad | Estado real | Detalle verificado en código |
| --- | --- | --- |
| Autenticación JWT + Refresh Token + Rate Limit + Login Pasaporte 3D (`AuthController`, `AuthScreen.tsx`) | **Implementado** | Registro (`201`), login (`200`), refresh rotativo, logout, `/auth/me`, política `auth-strict` (`429` RFC 7807), Login/Registro 3D sincronizado con Claro/Oscuro e indicador Bloq Mayús. |
| Catálogo DIVIPOLA completo con `ThermalFloor` (`municipalities.json`, `DbSeeder.cs`) | **Implementado** | 33 departamentos y 1.122 municipios con coordenadas y `ThermalFloor` precalculado en BD. |
| Rediseño UI/UX editorial, Modo Claro/Oscuro y acento personalizable (`index.css`, `ThemeFloatingMenu.tsx`, `colorUtils.ts`) | **Implementado** | Estética editorial beige/crema + Atlas Nocturno Slate sincronizados globalmente, 5 presets + selector libre HSV/HEX/RGB y guía independiente en `docs/GUIA_ESTILOS_UI_UX.md`. |
| Mapa nacional SVG Pan/Zoom táctil y Mapa departamental Leaflet (`ColombiaInteractiveSvgMap.tsx`, `RegionalExplorer.tsx`) | **Implementado** | Zoom `1x–5x` fluido, umbral anti-arrastre `> 6 px`, marcadores dinámicos y leyenda según color de acento. |
| Unificación de controles, ancho homologado, Cuadrícula y Ruleta (`CountryExplorer.tsx`, `RegionalExplorer.tsx`, `PassportVisualCard.tsx`, `DestinationRouletteModal.tsx`) | **Implementado** | Selector `[ Mapa \| Cuadrícula ]` flotante (`top-4 left-4`), panel lateral homologado, tarjetas fotográficas con `.passport-card-fallback` y botón único de Ruleta. |
| Multivisita completa, `Casa`, fechas híbridas, viajeros, etiquetas y compañeros (`MunicipalityDetail.tsx`, `TripsController.cs`) | **Implementado** | Vista `"Estás en casa"`, 5 pestañas, `EndDate`, `Accommodation`, `TravelersCount`, `Companions` con auto-captura y sugerencias `RECIENTES:`, 10 `TravelTags` desde BD, sellos grabados en Resumen, `DatePickerField` híbrido. |
| Clima histórico vía proxy backend Open-Meteo (`WeatherController.cs`, `WeatherService.cs`, `VisitRouteWeatherTab.tsx`) | **Implementado** | `GET /api/weather/historical` con timeout 3 s, caché en memoria, degradación elegante (`200 OK` con `weather: null`) y persistencia de `WeatherAvgTempC` y `WeatherCondition` en BD. |
| Finanzas por visita y Zona de Reportes + Sellos Globales (`VisitExpensesTab.tsx`, `TravelReports.tsx`, `PassportController.cs`, `PassportStampsSheet.tsx`) | **Implementado** | Categorías fijas/personalizadas, validación `AmountCop > 0`, promedio por persona, consolidado general, 13 hitos/sellos globales con toast multidispositivo y exportación `.xlsx`. |
| Muro de Recuerdos, WebP cliente, límite 5 MB y Exportaciones Directas (`MemoriesWall.tsx`, `photoOptimizer.ts`, `visitPdfGenerator.ts`, `storyCardGenerator.ts`) | **Implementado** | Muro 1 fila de 4 fotos + `+N`, compresión WebP cliente, límite 5 MB (`413`), `Title`+`Caption` editables, PDF directo multipágina (`jsPDF`) y Postal 9:16 (`1080×1920` Canvas 2D + proxy `/content`). |
| Mi Pasaporte (`AccountController.cs`, `ProfilePassportPage.tsx`) | **Implementado** | Hoja oficial con tipografía `Marcellus` unificada, edición de nombre sincronizada con BD, copia de seguridad completa, cambio de clave y eliminación definitiva de cuenta con lenguaje claro. |
| PWA instalable y Cola Offline persistente en IndexedDB (`vite.config.ts`, `offlineDrafts.ts`, `tripSync.ts`, `ConnectionBanner.tsx`) | **Implementado** | Manifiesto PWA + Workbox (`StaleWhileRevalidate` `/api/geo`, `NetworkOnly` `/api/auth`), borradores offline por `userId` y detección de conflictos `updatedAt` vs. `baseUpdatedAt`. |
| Suite QA automatizada y Paquete Documental Completo (`ColombiaTravel.Api.Tests`, `src/tests/`, `docs/*`, `README.md`, `backend/README.md`) | **Implementado** | `dotnet test` (7/7), `npm test` (4/4), Plan y Matriz QA, Manual Técnico del Sistema, Manual de Usuario, Guía de Estilos UI/UX y READMEs completos. |

### 3.3. Decisiones Abiertas (D-01 a D-09) — Resolución Verificada

| ID | Tema | Estado | Resolución confirmada en el código |
| --- | --- | --- | --- |
| **D-01** | Proveedor de almacenamiento | **Resuelto** | **Neon Object Storage (S3-compatible)** bajo `Storage:*` con fallback automático a `LocalPhotoStorage` (`/uploads`). |
| **D-02** | Tipo de clave primaria | **Resuelto** | `Guid` (`uuid`) para `ApplicationUser`, `TripEntry`, `ExpenseLog`, `TripPhoto` y `UserPassportStamp`; `int` para catálogos `PassportMilestone` y `TravelTag`; `string` (slug) para `Department`; `string(5)` (DIVIPOLA) para `Municipality`. |
| **D-03** | Campos del MER | **Resuelto** | `TripEntry` incorpora `Label`, `TripDate`, `EndDate`, `Accommodation`, `TravelersCount`, `Companions` (`text[]`), `WeatherAvgTempC`, `WeatherCondition` y `UpdatedAt`; `TripPhoto` incluye `Title` y `Caption`; `Municipality` incluye `ThermalFloor`. |
| **D-04** | Marca Casa | **Resuelto** | FK nullable `ApplicationUser.HomeMunicipalityId` (`OnDelete(SetNull)`) + endpoints `PUT /api/geo/home/{municipalityId}` y `DELETE /api/geo/home`. |
| **D-05** | Estado Visitado | **Resuelto** | Derivado dinámicamente en SQL (`m.Id == homeId \|\| m.TripEntries.Any(t => t.UserId == userId)`). |
| **D-06** | Fuente cartográfica | **Resuelto** | Polígonos SVG departamentales en `src/data/colombiaDepartamentos.json` y coordenadas DIVIPOLA en `backend/ColombiaTravel.Api/Data/Seed/municipalities.json` + Leaflet en `RegionalExplorer.tsx`. |
| **D-07** | Almacenamiento en el navegador | **Resuelto** | `localStorage` almacena solo sesión (`pasaporte.session`), tema/color y cachés ligeros por `userId`; **IndexedDB** (`offlineDrafts.ts`) persiste la cola de borradores offline aislada por `userId` y purgada al cerrar sesión. |
| **D-08** | Orden de creación de gastos y fotos | **Resuelto** | Flujo en dos pasos orquestado por `TripSync`: crea/actualiza `TripEntry` con `Guid` generado en cliente (idempotente), luego sincroniza gastos (`AmountCop > 0`) y fotos. |
| **D-09** | Privacidad de las fotos | **Resuelto** | `S3PhotoStorage` opera sobre bucket privado, guarda únicamente la `key` en BD, emite URLs prefirmadas de 60 min y provee stream autenticado `GET /api/trips/{tripId}/photos/{photoId}/content` para exportaciones PDF/PNG sin CORS. |

---

## 4. Requerimientos del Sistema

### 4.1. Requerimientos Funcionales (RF)

| ID | Módulo | Requerimiento funcional | Prioridad | Estado actual |
| --- | --- | --- | --- | --- |
| **RF-01** | Seguridad | Registro (`201`), inicio/cierre de sesión con JWT + refresh token rotativo y bloqueo de rutas privadas para usuarios no autenticados. | Alta | **Implementado** |
| **RF-02** | Exploración | Mapa interactivo de Colombia (33 divisiones con pan/zoom táctil y de escritorio) y 1.122 municipios (Leaflet con marcadores dinámicos), diferenciando visitados, pendientes y hogar. | Alta | **Implementado** |
| **RF-03** | Exploración | Alternar entre vista de Mapa y vista de Cuadrícula fotográfica mediante el control segmentado flotante `[ Mapa \| Cuadrícula ]` en `top-4 left-4`. | Alta | **Implementado** |
| **RF-04** | Exploración | Buscador en tiempo real, filtros (`Todos`, `Visitados`, `Pendientes`) debajo del contador y panel lateral de pasaporte abierto con ancho homologado entre vistas. | Alta | **Implementado** |
| **RF-05** | Descubrimiento | Ruleta (*¿A dónde ir hoy?*) con botón único en el panel lateral para elegir aleatoriamente un municipio pendiente del ámbito actual. | Media | **Implementado** |
| **RF-06** | Bitácora | Marcar/quitar un municipio como `Casa` sin crear viaje turístico, mostrando una vista limpia de residencia con sello circular punteado. | Media | **Implementado** |
| **RF-07** | Bitácora | Crear, editar y eliminar múltiples visitas independientes por municipio, con franja de vistas previas y 5 pestañas (`Resumen`, `Finanzas`, `Experiencia`, `Ruta y clima`, `Fotos`). | Alta | **Implementado** |
| **RF-08** | Bitácora | Capturar fechas (`TripDate` y `EndDate`), calificación, viajeros (`TravelersCount`), compañeros (`Companions`), etiquetas (`TravelTags`), hospedaje (`Accommodation`), gastronomía, anécdotas y recomendaciones (`No olvidar`). | Alta | **Implementado** |
| **RF-09** | Ruta y clima | Registrar medio de transporte, estado de carretera (`Excelente`, `Buena`, `Aceptable`, `Mala`), peajes y observaciones de ruta. | Alta | **Implementado** |
| **RF-10** | Ruta y clima | Consultar clima histórico automático con Open-Meteo vía backend (`GET /api/weather/historical`), mostrar piso térmico precalculado (`ThermalFloor`), persistir temperatura/condición y registrar percepción personal. | Media | **Implementado** |
| **RF-11** | Finanzas | Registrar, editar y eliminar ítems de gasto por visita (`AmountCop > 0`) en categorías fijas y personalizadas. | Alta | **Implementado** |
| **RF-12** | Finanzas | Calcular y consolidar el Gran Total, promedio por persona y distribución por categoría en una única tarjeta financiera por visita. | Alta | **Implementado** |
| **RF-13** | Recuerdos | Cargar (WebP cliente, máx. 5 MB), editar `Title`/`Caption`, visualizar en Lightbox y eliminar fotografías asociadas a una visita. | Alta | **Implementado** |
| **RF-14** | Recuerdos | Muro de Recuerdos agrupado por visita en 1 fila de hasta 4 columnas con botón `+N` y modal de galería completa, filtrable por departamento y búsqueda. | Media | **Implementado** |
| **RF-15** | Estado | Transición automática `Pendiente ↔ Visitado` según visitas registradas o marca `Casa`, recalculando contadores departamentales y nacionales. | Alta | **Implementado** |
| **RF-16** | Reportes | Mostrar gasto total de todos los viajes con desglose por categoría, departamento y viaje, filtros y exportaciones directas (Excel `.xlsx`, PDF de visita e Historia PNG `1080×1920`). | Alta | **Implementado** |
| **RF-17** | Reportes | Mostrar por departamento los municipios visitados, pendientes, porcentaje de avance y hoja de **Sellos Globales del Pasaporte** (`P-04`). | Alta | **Implementado** |
| **RF-18** | Conectividad | Mostrar aviso visible cuando no hay conexión con el servidor y conservar borradores en IndexedDB hasta reconectar. | Media | **Implementado** |
| **RF-19** | Personalización | Alternar entre Modo Claro y Modo Oscuro sincronizado en toda la app (incluyendo Login), personalizar el color de acento e indicar estado de **Bloq Mayús**. | Media | **Implementado** |
| **RF-20** | PWA | Permitir instalar la aplicación como PWA en Android, iOS y escritorio con manifiesto, íconos y caché de interfaz y catálogo geográfico. | Media | **Implementado** |
| **RF-21** | Cuenta (`P-10`) | Permitir editar el nombre visible del viajero, descargar copia de seguridad completa de la bitácora, cambiar contraseña y eliminar la cuenta definitivamente desde **Mi Pasaporte**. | Media | **Implementado** |

### 4.2. Requerimientos No Funcionales (RNF)

| ID | Atributo | Estado actual | Notas de verificación |
| --- | --- | --- | --- |
| **RNF-01** | Rendimiento (< 300 ms en mapas) | **Implementado** | Consultas SQL proyectadas (`AsNoTracking` + agregación única en `GetDepartmentsForUserAsync`) y mapa SVG GPU en cliente. |
| **RNF-02** | PWA y modo offline (Fase 2) | **Implementado** | PWA instalable + Service Worker Workbox + cola persistente de borradores offline en IndexedDB (`offlineDrafts.ts`) con detección de conflictos (`CP-08`, `CP-09`, `CP-13`). |
| **RNF-03** | Seguridad (BCrypt, JWT, CORS, Rate Limit) | **Implementado** | BCrypt + JWT + Refresh Token SHA-256 + CORS estricto en `Production` + Rate Limiting `auth-strict` (`429` RFC 7807, `CP-01`, `CP-02`). |
| **RNF-04** | Usabilidad y responsividad | **Implementado** | Diseño responsivo, controles unificados (`top-4 left-4`), ancho homologado, soporte táctil, `DatePickerField` híbrido y lenguaje sin tecnicismos (`CP-12`). |
| **RNF-05** | Optimización multimedia (WebP, 5 MB, lazy loading) | **Implementado** | Compresión WebP y remoción EXIF en cliente (`photoOptimizer.ts`), límite estricto 5 MB en backend (`413`, `CP-07`, `CP-10`) y `loading="lazy"`. |
| **RNF-06** | Resiliencia Open-Meteo | **Implementado** | Proxy backend con timeout de 3 s y caché en memoria; ante fallo o timeout responde `200 OK` con `weather: null` sin lanzar `500` (`CP-06`). |
| **RNF-07** | Integridad de datos en cascada | **Implementado** | `DeleteBehavior.Cascade` en `Users → Trips → Expenses/Photos/TripTags` y `Users → UserPassportStamps`, más limpieza de binarios en `IPhotoStorage`. |
| **RNF-08** | Escalabilidad multimedia (S3) | **Implementado** | `S3PhotoStorage` en bucket privado Neon Object Storage con URLs prefirmadas (60 min) y proxy autenticado `/content`. |
| **RNF-09** | Mantenibilidad, observabilidad, QA y Swagger | **Implementado** | Swagger/OpenAPI Bearer, `ProblemDetails` RFC 7807, Serilog estructurado, suites automatizadas xUnit (`7/7`) + Vitest (`4/4`) y documentación completa. |
| **RNF-10** | Privacidad y aislamiento por usuario | **Implementado** | Aislamiento estricto por `CurrentUserId` en BD (`CP-03`) y por `userId` en IndexedDB/cachés locales (`CP-08`). |
| **RNF-11** | Persistencia en servidor | **Implementado** | Toda la bitácora persiste en PostgreSQL Neon; `localStorage` no almacena bitácora. |

---

## 5. Épicas, Historias de Usuario y Criterios de Aceptación

- **Épica 0: Acceso, Seguridad, Privacidad y Conectividad**
  - **HU-00 (Implementada):** Registro, login 3D en pasaporte físico, refresh token automático, rate limit `auth-strict` e indicador Bloq Mayús.
  - **HU-08 (Implementada):** Aviso superior de desconexión (`ConnectionBanner`), cola offline persistente en IndexedDB con detección de conflictos y limpieza al cerrar sesión.
  - **HU-09 (`P-10`, Implementada):** Hoja **Mi Pasaporte** (`/perfil`) para editar nombre, descargar respaldo completo, cambiar contraseña y eliminar cuenta.
- **Épica 1: Exploración, Estética Editorial y Descubrimiento**
  - **HU-01 (Implementada):** Mapa nacional SVG con pan/zoom táctil, mapa departamental Leaflet, control `[ Mapa | Cuadrícula ]` en `top-4 left-4`, vista de cuadrícula fotográfica, buscador, filtros y panel derecho homologado.
  - **HU-02 (Implementada):** Ruleta (*¿A dónde ir hoy?*) en el panel lateral para elegir un municipio pendiente.
- **Épica 2: Bitácora Municipal, Residencia (`Casa`), Ruta y Clima**
  - **HU-03 (Implementada):** Flujo completo en `MunicipalityDetail`: Estado Hogar (`"Estás en casa"`), 0 visitas, 1 visita y 2+ visitas con franja horizontal y 5 pestañas + exportación PDF directo e Historia PNG `1080×1920`.
  - **HU-04 (Implementada):** Fechas inicio/fin (`DatePickerField`), viajeros, compañeros con `RECIENTES:`, etiquetas, hospedaje, ruta, transporte, peajes, clima histórico Open-Meteo vía backend, piso térmico `ThermalFloor`, gastronomía, anécdotas y recomendaciones.
- **Épica 3: Trazabilidad Financiera y Muro de Recuerdos**
  - **HU-05 (Implementada):** Tarjeta unificada de finanzas con categorías fijas/personalizadas, validación de montos positivos y promedio por persona.
  - **HU-06 (Implementada):** Subida WebP <= 5 MB, edición de título/descripción y Muro de Recuerdos en 1 fila de 4 fotos con botón `+N` y galería modal + Lightbox.
- **Épica 4: Reportes y Sellos Globales**
  - **HU-07 (Implementada):** Consolidado financiero total, por categoría, por departamento, avance de municipios faltantes, hoja de **Sellos Globales del Pasaporte (`P-04`)** y exportación a Excel (`.xlsx`).

---

## 6. Casos de Uso (Estado Actualizado)

| Caso de Uso | Estado | Implementación real |
| --- | --- | --- |
| **CU-00** Autenticar usuario y gestionar cuenta | **Implementado** | `AuthScreen.tsx` + `ProfilePassportPage.tsx` + `AuthController` + `AccountController`. |
| **CU-01** Explorar y filtrar territorio | **Implementado** | `CountryExplorer.tsx`, `ColombiaInteractiveSvgMap.tsx`, `RegionalExplorer.tsx`, `PassportVisualCard.tsx`. |
| **CU-02** Seleccionar destino con la Ruleta | **Implementado** | `DestinationRouletteModal.tsx` (sobre los municipios pendientes del contexto actual). |
| **CU-03** Registrar o gestionar múltiples visitas / Casa | **Implementado** | `MunicipalityDetail.tsx` + `TripsController` + `GeoController` (`SetHome` / `ClearHome`) + `TripSync` + `offlineDrafts.ts`. |
| **CU-04** Consultar clima histórico y piso térmico | **Implementado** | `WeatherController` (`GET /api/weather/historical`) + `WeatherService` (timeout 3 s + caché) + `useTripWeather.ts` + `VisitRouteWeatherTab.tsx`. |
| **CU-05** Registrar y consolidar gastos | **Implementado** | `VisitExpensesTab.tsx` + `TripsController` (`AddExpense`, `UpdateExpense`, `DeleteExpense`). |
| **CU-06** Administrar galería, Muro de Recuerdos y exportaciones | **Implementado** | `photoOptimizer.ts`, `VisitPhotosTab.tsx`, `MemoriesWall.tsx`, `TripsController` (upload, `/content`, PUT/DELETE), `MemoriesController`, `S3PhotoStorage`, `visitPdfGenerator.ts`, `storyCardGenerator.ts`. |
| **CU-07** Consultar reportes y sellos globales | **Implementado** | `TravelReports.tsx`, `PassportStampsSheet.tsx`, `ReportsController`, `PassportController`, exportación `.xlsx`. |

---

## 7. Arquitectura de Software (Real Implementada)

### 7.1. Vista de Componentes y Despliegue

```mermaid
flowchart LR
  subgraph Client["Navegador / PWA (React 19 + TypeScript + Vite 6 + Tailwind 4)"]
    UI["Vistas: AuthScreen 3D · CountryExplorer · RegionalExplorer · MunicipalityDetail · MemoriesWall · TravelReports · ProfilePassportPage"]
    Sync["TripSync + api.ts (JWT + Refresh + ProblemDetails)"]
    IDB[("IndexedDB\nofflineDrafts.ts")]
    Media["photoOptimizer.ts (WebP)\nvisitPdfGenerator.ts (jsPDF)\nstoryCardGenerator.ts (Canvas 2D)"]
    SW["Service Worker Workbox\n(vite-plugin-pwa)"]
  end

  subgraph Backend["API REST ASP.NET Core (.NET 10.0)"]
    Pipe["Pipeline: GlobalExceptionHandler · Serilog · CORS · RateLimiter (auth-strict) · JWT"]
    Controllers["9 Controladores: Health · Auth · Account · Geo · Passport · Trips · Memories · Reports · Weather"]
    Services["TokenService · PassportMilestoneService · WeatherService (3s + Cache) · IPhotoStorage (S3 / Local)"]
    EF["Entity Framework Core + DbSeeder (DIVIPOLA + Tags + Milestones)"]
  end

  DB[("PostgreSQL (Neon)\n10 tablas")]
  S3[("Neon Object Storage\nS3 Privado + URLs Prefirmadas")]
  OM["Open-Meteo API\n(Archive / Forecast)"]

  UI --> Sync
  UI --> Media
  Sync <--> IDB
  UI -.-> SW
  Sync -->|"HTTPS + Bearer JWT"| Pipe
  Media -->|"Upload WebP / Proxy /content"| Pipe
  Pipe --> Controllers
  Controllers --> Services
  Controllers --> EF
  EF --> DB
  Services -->|"Put / Get / Delete / PreSignedURL"| S3
  Services -->|"HTTPS GET (timeout 3s)"| OM
```

### 7.2. Flujo de Sincronización Offline y Clima Resiliente

```mermaid
sequenceDiagram
  autonumber
  actor U as Viajero
  participant App as Frontend (React + TripSync)
  participant IDB as IndexedDB (por userId)
  participant API as API .NET 10
  participant OM as Open-Meteo

  U->>App: Edita visita (fechas, gastos, compañeros, notas)
  App->>IDB: Guarda borrador local con baseUpdatedAt
  alt Con conexión
    App->>API: PUT /api/trips/{id}
    API-->>App: 200 OK (nuevo UpdatedAt)
    App->>IDB: Limpia borrador sincronizado
  else Sin conexión
    App-->>U: ConnectionBanner avisa "Guardado localmente"
  end

  U->>App: Abre pestaña Ruta y clima
  App->>API: GET /api/weather/historical?municipalityId=05001&date=2025-05-10
  API->>OM: GET archive/forecast (timeout 3 s)
  alt Open-Meteo responde
    OM-->>API: Temperatura y código WMO
    API-->>App: 200 OK { thermalFloor, weather }
  else Open-Meteo falla o expira
    API-->>App: 200 OK { thermalFloor, weather: null }
  end
```

---

## 8. Modelo Entidad-Relación (MER) y Diccionario de Datos Real

El siguiente MER refleja exactamente las **10 entidades** de Entity Framework Core en `backend/ColombiaTravel.Api/Models/Entities.cs` y `AppDbContext.cs` (las 7 migraciones aplicadas hasta la fecha).

```mermaid
erDiagram
  ApplicationUser ||--o{ TripEntry : "registra (Cascade)"
  ApplicationUser ||--o{ UserPassportStamp : "desbloquea (Cascade)"
  Municipality ||--o{ ApplicationUser : "es hogar (SetNull)"
  Department ||--|{ Municipality : "contiene (Restrict)"
  Department ||--o{ UserPassportStamp : "sello depto (Restrict)"
  PassportMilestone ||--o{ UserPassportStamp : "define hito (Cascade)"
  Municipality ||--o{ TripEntry : "recibe (Restrict)"
  TripEntry ||--o{ ExpenseLog : "incluye (Cascade)"
  TripEntry ||--o{ TripPhoto : "incluye (Cascade)"
  TripEntry ||--o{ TripEntryTag : "etiquetada (Cascade)"
  TravelTag ||--o{ TripEntryTag : "asociada (Cascade)"

  ApplicationUser {
    uuid Id PK
    varchar Name
    varchar Email UK
    text PasswordHash
    text RefreshTokenHash
    datetime RefreshTokenExpiryTime
    varchar HomeMunicipalityId FK
    datetime CreatedAt
  }
  Department {
    varchar Id PK
    varchar Code UK
    varchar Name
    varchar Capital
    double Latitude
    double Longitude
    int TotalMunicipalities
    text Description
  }
  Municipality {
    varchar Id PK
    varchar Name
    varchar DepartmentId FK
    double Latitude
    double Longitude
    varchar ThermalFloor
  }
  TripEntry {
    uuid Id PK
    varchar MunicipalityId FK
    uuid UserId FK
    date TripDate
    date EndDate
    varchar Label
    int Rating
    int TravelersCount
    varchar Accommodation
    text Summary
    text FoodReview
    text FavoriteDish
    text DoNotForgetNotes
    varchar TransportMode
    varchar RoadCondition
    text TransportNotes
    int TollCount
    varchar ClimateFeeling
    varchar ClimateNotes
    numeric WeatherAvgTempC
    varchar WeatherCondition
    text_array Companions
    datetime CreatedAt
    datetime UpdatedAt
  }
  ExpenseLog {
    uuid Id PK
    uuid TripEntryId FK
    varchar Category
    numeric AmountCop
    date Date
    varchar Notes
  }
  TripPhoto {
    uuid Id PK
    uuid TripEntryId FK
    varchar Url
    varchar Title
    varchar Caption
    datetime UploadedAt
  }
  TravelTag {
    int Id PK
    varchar Code UK
    varchar Name
    varchar Icon
    int DisplayOrder
    boolean IsActive
  }
  TripEntryTag {
    uuid TripEntryId PK
    int TravelTagId PK
  }
  PassportMilestone {
    int Id PK
    varchar Code UK
    varchar Category
    varchar Title
    varchar Subtitle
    varchar StampCode
    varchar RuleType
    int TargetValue
    int DisplayOrder
    boolean IsActive
  }
  UserPassportStamp {
    uuid Id PK
    uuid UserId FK
    int MilestoneId FK
    varchar DepartmentId FK
    varchar StampKey UK
    datetime UnlockedAt
    datetime SeenAt
  }
```

### Diccionario de Datos Real (10 Tablas)
- **`Users` (`ApplicationUser`):** `Id (uuid PK)`, `Name (varchar 100)`, `Email (varchar 150 UK)`, `PasswordHash`, `RefreshTokenHash (index)`, `RefreshTokenExpiryTime`, `HomeMunicipalityId (FK -> Municipalities.Id, SetNull)`, `CreatedAt`.
- **`Departments` (`Department`):** `Id (string PK, slug)`, `Code (varchar 2 UK)`, `Name (varchar 100)`, `Capital (varchar 100)`, `Latitude`, `Longitude`, `TotalMunicipalities`, `Description`.
- **`Municipalities` (`Municipality`):** `Id (varchar 5 PK, código DIVIPOLA)`, `Name (varchar 150)`, `DepartmentId (FK, Restrict)`, `Latitude`, `Longitude`, `ThermalFloor (varchar 20: caliente|templado|frio|paramo)`.
- **`TripEntries` (`TripEntry`):** `Id (uuid PK)`, `MunicipalityId (FK, Restrict)`, `UserId (FK, Cascade)`, `TripDate (date)`, `EndDate (date nullable)`, `Label (varchar 100)`, `Rating (1..5)`, `TravelersCount (1..99, default 1)`, `Accommodation (varchar 150)`, `Summary`, `FoodReview`, `FavoriteDish`, `DoNotForgetNotes`, `TransportMode`, `RoadCondition`, `TransportNotes`, `TollCount`, `ClimateFeeling (varchar 20)`, `ClimateNotes (varchar 1000)`, `WeatherAvgTempC (numeric 4,1)`, `WeatherCondition (varchar 50)`, `Companions (text[] NOT NULL default '{}')`, `CreatedAt`, `UpdatedAt`.
- **`Expenses` (`ExpenseLog`):** `Id (uuid PK)`, `TripEntryId (FK Cascade)`, `Category (varchar 50)`, `AmountCop (numeric 18,2, > 0)`, `Date (date)`, `Notes (varchar 500)`.
- **`TripPhotos` (`TripPhoto`):** `Id (uuid PK)`, `TripEntryId (FK Cascade)`, `Url (varchar 500 — S3 Key o ruta local)`, `Title (varchar 120)`, `Caption (varchar 255)`, `UploadedAt`.
- **`TravelTags` (`TravelTag`):** `Id (int PK)`, `Code (varchar 40 UK)`, `Name (varchar 60)`, `Icon (varchar 40)`, `DisplayOrder`, `IsActive`.
- **`TripEntryTags` (`TripEntryTag`):** clave compuesta `(TripEntryId FK Cascade, TravelTagId FK Cascade)`.
- **`PassportMilestones` (`PassportMilestone`):** `Id (int PK)`, `Code (varchar 60 UK)`, `Category (varchar 30)`, `Title (varchar 100)`, `Subtitle (varchar 200)`, `StampCode (varchar 40)`, `RuleType (varchar 40)`, `TargetValue`, `DisplayOrder`, `IsActive`.
- **`UserPassportStamps` (`UserPassportStamp`):** `Id (uuid PK)`, `UserId (FK Cascade)`, `MilestoneId (FK Cascade nullable)`, `DepartmentId (FK Restrict nullable)`, `StampKey (varchar 80, UK con UserId)`, `UnlockedAt`, `SeenAt (index con UserId)`.

---

## 9. Especificación de Endpoints (Contrato de API REST Real — 36 Rutas)

- **URL base local:** `https://localhost:7080/api` / `http://localhost:5080/api` (configurable vía `VITE_API_URL`) · Swagger en `/swagger`.
- **Encabezados:** `Authorization: Bearer <jwt_token>` en rutas protegidas; cabeceras expuestas por CORS: `X-Total-Count`, `X-Page`, `X-Page-Size`, `X-Total-Pages`, `Retry-After`, `Content-Disposition`.
- **Errores estandarizados:** contrato **RFC 7807 `ProblemDetails`** (`application/problem+json` con `traceId`).

| Módulo | Método | Ruta real | Auth / Política | Descripción |
| --- | --- | --- | --- | --- |
| Health | `GET` | `/api/health` | Pública | Verifica disponibilidad del servidor (`ConnectionBanner` y `HEALTHCHECK`). |
| Auth | `POST` | `/api/auth/register` | Pública · `auth-strict` | Registra usuario (BCrypt), devuelve `201 Created` con `token` + `refreshToken` (`409` si duplicado). |
| Auth | `POST` | `/api/auth/login` | Pública · `auth-strict` | Valida credenciales y emite `token` + `refreshToken` (`401` si inválidas, `429` si excede límite). |
| Auth | `POST` | `/api/auth/refresh` | Pública | Rota el refresh token (SHA-256) y emite nuevo par de tokens. |
| Auth | `POST` | `/api/auth/logout` | JWT | Revoca el refresh token del usuario actual. |
| Auth | `GET` | `/api/auth/me` | JWT | Retorna perfil básico del usuario y `homeMunicipalityId`. |
| Account | `GET` | `/api/account/profile` | JWT | Perfil completo para **Mi Pasaporte** (datos, hogar, fecha de ingreso y avance). |
| Account | `PUT` | `/api/account/profile` | JWT | Actualiza el nombre visible del viajero (`Users.Name`). |
| Account | `GET` | `/api/account/export` | JWT | Descarga respaldo completo de perfil, hogar, sellos, visitas, gastos y fotos. |
| Account | `POST` | `/api/account/change-password` | JWT · `auth-strict` | Valida clave actual, actualiza hash BCrypt y revoca sesiones previas. |
| Account | `DELETE` | `/api/account` | JWT · `auth-strict` | Elimina definitivamente cuenta, visitas, gastos, sellos y fotos en S3/disco. |
| Geo | `GET` | `/api/geo/departments` | JWT | Lista los 33 departamentos con progreso agregado del usuario. |
| Geo | `GET` | `/api/geo/departments/{departmentId}/municipalities` | JWT | Lista municipios con `thermalFloor`, `isVisited`, `isHome` y `tripsCount`. |
| Geo / Casa | `PUT` | `/api/geo/home/{municipalityId}` | JWT | Marca el municipio hogar del usuario (`204 No Content`). |
| Geo / Casa | `DELETE` | `/api/geo/home` | JWT | Quita la marca de municipio hogar (`204 No Content`). |
| Passport | `GET` | `/api/passport/milestones` | JWT | Evalúa y devuelve los sellos globales desbloqueados, pendientes y no vistos (`P-04`). |
| Passport | `POST` | `/api/passport/milestones/mark-seen` | JWT | Marca sellos recién desbloqueados como vistos (`SeenAt`) para sincronía multidispositivo. |
| Trips | `GET` | `/api/trips` | JWT | Lista visitas del usuario con gastos, fotos firmadas, etiquetas, compañeros y cabeceras de paginación. |
| Trips | `GET` | `/api/trips/paged` | JWT | Retorna `PagedResult<TripResponse>` paginado (`items`, `totalCount`, `page`, `pageSize`, `totalPages`). |
| Trips | `GET` | `/api/trips/tags` | JWT | Devuelve el catálogo activo de 10 etiquetas de viaje desde PostgreSQL (`P-12`). |
| Trips | `GET` | `/api/trips/companions` | JWT | Devuelve lista deduplicada de compañeros registrados por el usuario. |
| Trips | `GET` | `/api/trips/municipality/{municipalityId}` | JWT | Lista todas las visitas propias de un municipio específico. |
| Trips | `GET` | `/api/trips/{id:guid}` | JWT | Detalle de una visita propia (`TotalSpentCop`, `Expenses`, `Photos`, `Tags`, `Companions`). |
| Trips | `POST` | `/api/trips` | JWT | Crea visita (idempotente por `id` GUID; valida `EndDate >= TripDate`). |
| Trips | `PUT` | `/api/trips/{id:guid}` | JWT | Actualiza campos escalares, etiquetas y compañeros; refresca `UpdatedAt`. |
| Trips | `DELETE` | `/api/trips/{id:guid}` | JWT | Elimina visita, gastos, etiquetas y fotos (BD + S3/disco). |
| Gastos | `POST` | `/api/trips/{id:guid}/expenses` | JWT | Crea gasto (idempotente por `id` GUID; valida `AmountCop > 0`). |
| Gastos | `PUT` | `/api/trips/{id:guid}/expenses/{expenseId:guid}` | JWT | Actualiza un gasto existente (valida `AmountCop > 0`). |
| Gastos | `DELETE` | `/api/trips/{id:guid}/expenses/{expenseId:guid}` | JWT | Elimina un gasto. |
| Fotos | `POST` | `/api/trips/{id:guid}/photos` | JWT | Sube imagen (`multipart/form-data`, máx. **5 MB** / `413`), guarda en S3/local y retorna URL firmada. |
| Fotos | `GET` | `/api/trips/{tripId:guid}/photos/{photoId:guid}/content` | JWT | Proxy autenticado que transmite la foto desde S3/disco para exportaciones PDF y Postal PNG sin bloqueos CORS. |
| Fotos | `PUT` | `/api/trips/{id:guid}/photos/{photoId:guid}` | JWT | Actualiza `Title` y `Caption` de una foto propia. |
| Fotos | `DELETE` | `/api/trips/{id:guid}/photos/{photoId:guid}` | JWT | Elimina foto de BD y de S3/disco. |
| Recuerdos | `GET` | `/api/memories?departmentId=&search=` | JWT | Muro de recuerdos agrupado por visita con filtros. |
| Reportes | `GET` | `/api/reports/summary` | JWT | Gasto total, por categoría, por departamento y progreso de los 33 departamentos. |
| Clima | `GET` | `/api/weather/historical?municipalityId=&date=` | JWT | Proxy resiliente a Open-Meteo (timeout 3 s + caché) + `thermalFloor` (`200 OK` con `weather: null` en fallo). |

---

## 10. Plan de Despliegue y DevOps (Estado Real)

- **Frontend (GitHub Pages):** `.github/workflows/deploy-pages.yml` compila en cada `push` a `main` con Node 20, inyecta `VITE_API_URL` y `VITE_BASE`, copia `dist/index.html` a `dist/404.html` para soporte SPA y publica `dist/`. *(No existe pipeline CI redundante; las pruebas se ejecutan localmente vía `dotnet test` y `npm test`).*
- **Backend (Contenedor Docker `.NET 10`):** `backend/Dockerfile` multi-stage (`sdk:10.0` → `aspnet:10.0`), usuario no-root `$APP_UID`, puerto `8080` y `HEALTHCHECK` contra `/api/health`.
- **Configuración segura por entorno:** `appsettings.Production.json` restringe `Cors:Origins` a `["https://mafe-palacio.github.io"]` y `Program.cs` descarta automáticamente `*` fuera de `Development`.
- **Variables de entorno reales del backend:** `ConnectionStrings__DefaultConnection`, `Jwt__Key`, `Jwt__Issuer`, `Jwt__Audience`, `Storage__ServiceUrl`, `Storage__Region`, `Storage__Bucket`, `Storage__AccessKey`, `Storage__SecretKey`, `Storage__UrlExpiryMinutes`, `Cors__Origins__0`.
- **Observabilidad:** logging estructurado con **Serilog** + trazabilidad `traceId` en `ProblemDetails`. Ver detalles operativos en [docs/MANUAL_SISTEMA.md](./docs/MANUAL_SISTEMA.md) y [backend/README.md](./backend/README.md).

---

## 11. Matriz de Trazabilidad Actualizada

> Ver el plan detallado de pruebas, comandos de ejecución y resultados verificados en [docs/PLAN_Y_MATRIZ_QA.md](./docs/PLAN_Y_MATRIZ_QA.md).

| Objetivo específico | RF / RNF | Épica / HU | CU | Estado actual | Prueba QA |
| --- | --- | --- | --- | --- | --- |
| Seguridad, sesión y rate limit | RF-01, RNF-03, P-08 | Épica 0 / HU-00 | CU-00 | **Implementado** | **CP-01, CP-02, CP-11** (Aprobado) |
| Aislamiento entre usuarios | RNF-10 | Transversal | CU-00 / CU-03 | **Implementado** | **CP-03, CP-08** (Aprobado) |
| Conectividad, PWA y borradores IndexedDB | RF-18, RF-20, RNF-02 | Épica 0 / HU-08 | CU-03 | **Implementado** | **CP-08, CP-09, CP-11, CP-13** (Aprobado) |
| OE-1: Mapa, cuadrícula y avance | RF-02, RF-03, RF-04, RF-15, RF-19 | Épica 1 / HU-01 | CU-01 | **Implementado** | **CP-12** (Verificado) |
| OE-1: Ruleta de destinos | RF-05 | Épica 1 / HU-02 | CU-02 | **Implementado** | **CP-12** (Verificado) |
| OE-2: Multivisita, fechas, hospedaje, viajeros y `Casa` | RF-06, RF-07, RF-08, RF-09 | Épica 2 / HU-03 / HU-04 | CU-03 | **Implementado** | **CP-03, CP-04, CP-05, CP-12** (Aprobado) |
| OE-5: Clima histórico, resiliencia y piso térmico | RF-10, RNF-06, P-05 | Épica 2 / HU-04 | CU-04 | **Implementado** | **CP-06, CP-12** (Aprobado) |
| OE-3: Finanzas por categorías y promedio por persona | RF-11, RF-12 | Épica 3 / HU-05 | CU-05 | **Implementado** | **CP-04, CP-13** (Aprobado) |
| OE-4: Galería, Muro de Recuerdos, WebP y 5 MB | RF-13, RF-14, RNF-05, P-06, P-07 | Épica 3 / HU-06 | CU-06 | **Implementado** | **CP-07, CP-10, CP-12, CP-13** (Aprobado) |
| OE-6: Reportes, Excel, PDF e Historia PNG | RF-16, RF-17 | Épica 4 / HU-07 | CU-07 | **Implementado** | **CP-12, CP-13** (Verificado) |
| Sellos globales, Mi Pasaporte, Etiquetas y Compañeros | RF-21, P-04, P-09, P-10, P-12 | Épica 0 / Extensiones | CU-00 / CU-07 | **Implementado** | **CP-01, CP-02, CP-05, CP-11, CP-12, CP-13** (Aprobado) |

---

## 12. Análisis de Brechas y Propuestas de Mejora

### 12.1. Estado de Propuestas (P-01 a P-12)

| ID | Propuesta | Estado real | Esfuerzo restante |
| --- | --- | --- | --- |
| **P-01** | Reportes ampliados (costo/día, gráfico mensual) | **Pendiente (opcional)** *(ya existe exportación `.xlsx` y promedio por persona en resumen de visita)* | Medio |
| **P-02** | Presupuesto planeado frente a real | **Pendiente (opcional)** | Bajo |
| **P-03** | Lista de deseos (`Quiero ir`) y prioridad en Ruleta | **Pendiente (opcional)** | Bajo–Medio |
| **P-04** | Sellos e hitos globales del pasaporte (13 hitos + depto completo) | **Implementado** (`PassportController`, `PassportStampsSheet.tsx`, tabla `PassportMilestones`) | — |
| **P-05** | Piso térmico precalculado por altitud en `municipalities.json` | **Implementado** (`ThermalFloor` en 1.122 municipios) | — |
| **P-06** | Compresión y conversión a WebP en el cliente (eliminando EXIF) | **Implementado** (`photoOptimizer.ts` + límite 5 MB en backend) | — |
| **P-07** | Fotos privadas con URL prefirmadas | **Implementado** (`S3PhotoStorage.cs`, 60 min + proxy autenticado `/content`) | — |
| **P-08** | Endurecimiento de sesión (JWT + refresh + 401 global + rate limiting) | **Implementado** (`auth-strict`, CORS estricto, Serilog) | — |
| **P-09** | Contrato `ProblemDetails` y paginación en `GET /api/trips` | **Implementado** (`GlobalExceptionHandler`, `PagedResult<T>`, cabeceras `X-Total-Count`) | — |
| **P-10** | Exportar bitácora completa, perfil y eliminar cuenta | **Implementado** (`AccountController`, pestaña `Mi Pasaporte` `/perfil`) | — |
| **P-11** | Bitácora familiar compartida (grupos y roles) | **Pendiente (opcional)** | Alto |
| **P-12** | Etiquetas de viaje y compañeros de viaje | **Implementado** (`TravelTags`, `TripEntry.Companions`, `TripTagsAndCompanionsEditor.tsx`) | — |

---

## 13. Anexos y Entregables de Cierre

- **13.1. Plan y matriz de casos de prueba (QA):** **Implementado y verificado** en [docs/PLAN_Y_MATRIZ_QA.md](./docs/PLAN_Y_MATRIZ_QA.md), respaldado por `dotnet test backend/ColombiaTravel.sln` (`7/7` pruebas xUnit: `CP-01`–`CP-07`) y `npm test` (`4/4` pruebas Vitest: `CP-08`–`CP-11`).
- **13.2. Manuales de instalación, sistema y usuario:** **Implementados** en:
  - [README.md](./README.md) — Inicio rápido e índice general.
  - [backend/README.md](./backend/README.md) — Manual técnico del backend (referenciado por `Program.cs`).
  - [docs/MANUAL_SISTEMA.md](./docs/MANUAL_SISTEMA.md) — Manual técnico de arquitectura, flujos, despliegue y operación.
  - [docs/MANUAL_USUARIO.md](./docs/MANUAL_USUARIO.md) — Manual práctico de usuario en lenguaje claro y sin tecnicismos.
- **13.3. Guía de estilos UI/UX y sistema de diseño independiente:** **Implementada** en [docs/GUIA_ESTILOS_UI_UX.md](./docs/GUIA_ESTILOS_UI_UX.md) con todos los tokens de Modo Claro/Oscuro, paleta de acentos dinámicos, jerarquía tipográfica, patrones de componentes, ilustraciones estilo sello grabado y lineamientos de accesibilidad.
