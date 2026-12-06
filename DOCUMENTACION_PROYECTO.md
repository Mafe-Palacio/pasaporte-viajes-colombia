# Documentación de Ingeniería de Software — Especificación de Requerimientos (SRS)

## Bitácora de Viajes Colombia — *Pasaporte de Viajes*

Especificación técnica y funcional sincronizada con el estado real del repositorio (frontend React/TypeScript/Tailwind CSS + PWA y backend ASP.NET Core .NET 10.0 + PostgreSQL/Neon + S3).

| Dato | Detalle |
| --- | --- |
| **Autor original** | Wiver Geiverk Calderón Rueda |
| **Fecha de elaboración original** | 2 de diciembre de 2026 |
| **Última auditoría y actualización** | 6 de diciembre de 2026 |
| **Versión del documento** | **1.2** (sincronizada con código real) |
| **Stack tecnológico** | React 19, TypeScript, Vite 6, Tailwind CSS 4, Leaflet, `vite-plugin-pwa`; C# con ASP.NET Core (`.NET 10.0`), EF Core, PostgreSQL (Neon), Neon Object Storage compatible con S3 (`AWSSDK.S3`) |
| **Ubicación** | Medellín, Antioquia, Colombia |

> **Nota sobre formato:** En el repositorio no existía un archivo `.docx` ni `README.md` previo; este archivo `DOCUMENTACION_PROYECTO.md` consolida y actualiza la especificación SRS v1.1 contrastada línea a línea contra el código fuente real del frontend y del backend.

---

## Historial de versiones

| Versión | Fecha | Descripción |
| --- | --- | --- |
| 1.0 | 2 de diciembre de 2026 | Versión inicial de la especificación. |
| 1.1 | 2 de diciembre de 2026 | Revisión de consistencia de diagramas; incorporación del módulo de reportes, aviso de conexión, decisiones abiertas y análisis de mejoras (sección 12). |
| **1.2** | **6 de diciembre de 2026** | **Auditoría integral código vs. documentación:** actualización del rediseño UI/UX editorial (beige/crema y pasaporte físico 3D), Modo Claro/Oscuro sincronizado y color de acento personalizable, pan/zoom táctil del mapa nacional y marcadores dinámicos departamentales, unificación de controles y ancho homologado, cuadrícula fotográfica, Muro de Recuerdos en 1 fila con botón `+N` y galería modal, estado limpio `"Estás en casa"`, configuración PWA (`vite-plugin-pwa`), cierre de decisiones D-01..D-09 y alineación exacta de MER, diccionario de datos y contratos REST con la implementación real. |

---

## 1. Introducción

### 1.1. Alcance
**Bitácora de Viajes Colombia (Pasaporte de Viajes)** es una aplicación web responsiva e instalable (PWA) enfocada en el turismo nacional y la memoria viajera personal y familiar. Permite a cada viajero registrarse, mantener su bitácora privada y documentar, visualizar y analizar sus recorridos por los 32 departamentos más Bogotá D.C. y los 1,122 municipios de Colombia.

El alcance comprende:
- **Acceso y seguridad:** registro, inicio/cierre de sesión, renovación automática con *refresh tokens* rotativos y aislamiento estricto por usuario mediante JWT y hash BCrypt.
- **Exploración geográfica interactiva:** mapa nacional SVG con pan/zoom táctil y de escritorio, mapa departamental Leaflet con marcadores dinámicos y vista de cuadrícula fotográfica, buscador en tiempo real, filtros (`Todos`, `Visitados`, `Pendientes`) e indicadores de avance territorial.
- **Gestión de visitas múltiples y marca de residencia (`Casa`):** registro de una o varias visitas por municipio con gastos, transporte, clima histórico/percibido, gastronomía, anécdotas, recomendaciones, exportación PDF e Historia PNG; además de una vista especial limpia de residencia cuando un municipio se marca como `Casa`.
- **Consolidación financiera:** trazabilidad de la inversión por viaje y por municipio en categorías fijas y personalizadas.
- **Galería y Muro de Recuerdos:** muro fotográfico agrupado por visita en una sola fila horizontal con botón `+N`, modal de galería completa y Lightbox.
- **Zona de Reportes:** consolidado financiero total, por categoría, por departamento, avance territorial por departamento y exportación a Excel (`.xlsx`).
- **Descubrimiento lúdico (Ruleta):** herramienta *¿A dónde ir hoy?* para elegir aleatoriamente un municipio pendiente en el ámbito nacional o departamental.
- **Personalización e instalabilidad:** Modo Claro/Oscuro sincronizado globalmente (incluyendo Login), color de sombreado personalizable y soporte PWA instalable en Android, iOS y escritorio.

### 1.2. Objetivo General
Desarrollar una plataforma digital centralizada que permita a los usuarios documentar, organizar y conservar la trazabilidad completa de sus viajes por Colombia, consolidando métricas financieras, rutas, condiciones climáticas, experiencias gastronómicas y memorias fotográficas por departamento y municipio.

### 1.3. Objetivos Específicos
1. **OE-1:** Diseñar una interfaz intuitiva con estética editorial de pasaporte físico, vista de mapa interactivo y cuadrícula fotográfica para el seguimiento del avance territorial.
2. **OE-2:** Implementar un módulo multivisita por municipio que capture variables cuantitativas (gastos, clima histórico y percibido, transporte, peajes) y cualitativas (anécdotas, gastronomía, recomendaciones), diferenciando el municipio de residencia (`Casa`).
3. **OE-3:** Consolidar la gestión financiera del viaje mediante el desglose y categorización de costos con visualizaciones sintéticas.
4. **OE-4:** Desarrollar una galería fotográfica interactiva y un Muro de Recuerdos agrupado por visita para preservar el valor emocional del viaje.
5. **OE-5:** Integrar servicios meteorológicos externos (Open-Meteo) para consultar automáticamente el clima histórico según fecha y coordenadas, junto con la sugerencia de piso térmico.
6. **OE-6:** Ofrecer una zona de reportes con el gasto consolidado de todos los viajes, avance territorial por departamento y exportación de datos.

### 1.4. Convenciones de Estado
- **Implementado:** existe en el repositorio, compila y opera de extremo a extremo.
- **Parcial:** existe y funciona una parte importante, pero falta completar un aspecto especificado en el SRS (se detalla la brecha exacta).
- **Pendiente:** aún no ha sido construido.
- **Resuelto (decisión):** una decisión abierta (D-01..D-09) ya quedó zanjada en el código real.

---

## 2. Información del Dominio del Problema

### 2.1. Contexto
El turismo interno y familiar carece de una herramienta dedicada que combine cartografía territorial de Colombia, memoria fotográfica y control financiero real de cada viaje. Los recuerdos y gastos suelen quedar dispersos entre galerías del celular, notas sueltas y chats, perdiendo trazabilidad sobre qué municipios se han visitado y cómo fue cada experiencia.

### 2.2. Glosario de Términos
- **Bitácora / Pasaporte de viaje:** registro cronológico de experiencias, finanzas y fotografías del viajero en Colombia.
- **Visita / Viaje (`TripEntry`):** instancia individual de permanencia o exploración en un municipio en una fecha dada.
- **Municipio visitado / pendiente:** un municipio se considera visitado si el usuario tiene al menos una visita registrada allí o si lo marcó como `Casa`; de lo contrario es pendiente.
- **Casa (`HomeMunicipalityId`):** municipio de residencia del usuario, con sello circular de residencia y vista limpia sin pestañas de visita turística.
- **DIVIPOLA:** codificación oficial del DANE (2 dígitos departamento, 5 dígitos municipio; 33 divisiones y 1,122 municipios).
- **Piso térmico:** clasificación climática por altitud (`caliente` < 1,000 m, `templado` 1,000–2,000 m, `frio` 2,000–3,000 m, `paramo` > 3,000 m).
- **Control segmentado:** selector flotante tipo píldora `[ Mapa | Cuadrícula ]` ubicado en la esquina superior izquierda del área cartográfica.
- **JWT + Refresh Token:** esquema de autenticación con *access token* (60 min) y *refresh token* rotativo (7 días, almacenado como hash SHA-256).

---

## 3. Estado Actual del Desarrollo y Backlog Técnico

### 3.1. Definiciones Tecnológicas Confirmadas (Verificadas en Código)
- **Backend (`backend/ColombiaTravel.Api`):**
  - C# con ASP.NET Core sobre **`.NET 10.0`** y Entity Framework Core (`Npgsql.EntityFrameworkCore.PostgreSQL 10.0.*`).
  - Seguridad: `BCrypt.Net-Next 4.0.3`, `Microsoft.AspNetCore.Authentication.JwtBearer 10.0.*` (JWT 60 min + Refresh Token 7 días con hash SHA-256).
  - Almacenamiento multimedia: abstracción `IPhotoStorage` con **`S3PhotoStorage`** (`AWSSDK.S3 4.*`, orientado a **Neon Object Storage compatible con S3**, bucket privado y **URLs prefirmadas de 60 min**) y respaldo automático **`LocalPhotoStorage`** (`/uploads`) cuando no se configura `Storage:ServiceUrl`.
  - Documentación API: `Swashbuckle.AspNetCore 6.*` (Swagger/OpenAPI con esquema Bearer).
  - Sembrado inicial idempotente: `DbSeeder.cs` alimentado por `Data/Seed/departments.json` (33 registros) y `Data/Seed/municipalities.json` (1,122 registros DIVIPOLA con `latitude` y `longitude`).
- **Base de datos:** PostgreSQL administrado en **Neon**, con `EnableRetryOnFailure` para despertares en frío y migraciones automáticas en el arranque (`InitialCreate`, `AddClimateToTrips`).
- **Frontend (`src/`):**
  - SPA en **React 19**, **TypeScript 5.8**, **Vite 6.2**, **Tailwind CSS 4** (`@tailwindcss/vite`), **Lucide React**, **Motion**, **Leaflet** (mapa municipal interactivo), **`html2canvas`** (tarjetas compartibles Historia PNG), **`xlsx`** (exportación Excel de reportes) y **`vite-plugin-pwa 2.0` + Workbox** (PWA instalable).
  - Estética editorial cálida beige/crema (`#F8F4ED` canvas, `#F5F0E6` cartografía, `#FAF7F2` papel, `#2C1E1B` tinta, acento por defecto Rosa Pastel `#EFA3B5`) con tipografías `Marcellus`, `Plus Jakarta Sans` e `IBM Plex Mono`, soporte completo **Modo Claro / Modo Oscuro** y color de acento personalizable desde `ThemeFloatingMenu`.
  - Sincronización optimista en memoria hacia la API mediante `TripSync` (`src/services/tripSync.ts`) con reintentos automáticos y detección de conectividad (`ConnectionBanner.tsx` + `GET /api/health`).
  - Cliente HTTP con encabezado `ngrok-skip-browser-warning: true` para desarrollo con túneles ngrok.

### 3.2. Backlog de Funcionalidades: Estado Actual Sincronizado

| Funcionalidad | Estado real | Detalle verificado en código |
| --- | --- | --- |
| Autenticación JWT + Refresh Token + Login Pasaporte 3D (`AuthController`, `AuthScreen.tsx`) | **Implementado** | Registro, login, refresh rotativo, logout, `/auth/me`, manejo global de 401. Login/Registro rediseñado como pasaporte físico colombiano 3D abierto con tapa vinotinto, escudo dorado, fondo de mapa animado y soporte Claro/Oscuro sincronizado. |
| Catálogo DIVIPOLA (`departments.json`, `municipalities.json`, `DbSeeder.cs`) | **Parcial** | 33 departamentos y 1,122 municipios con `latitude` y `longitude` ya sembrados. **Pendiente:** campo `ThermalFloor` en `municipalities.json` y tabla `Municipalities`. |
| Rediseño UI/UX editorial, Modo Claro/Oscuro y acento personalizable (`index.css`, `ThemeFloatingMenu.tsx`, `colorUtils.ts`) | **Implementado** | Estética editorial beige/crema + pasaporte abierto, Modo Claro y Oscuro sincronizados en toda la app (incluyendo Login, sin botón duplicado), selector de color de sombreado en menú flotante inferior derecho. |
| Mapa nacional SVG con Pan/Zoom táctil y Mapa departamental Leaflet (`ColombiaInteractiveSvgMap.tsx`, `RegionalExplorer.tsx`) | **Implementado** | Zoom `1x–5x` fluido (arrastre 1 dedo/mouse, pinch-to-zoom 2 dedos, rueda, doble toque/clic, protección drag vs. clic >6px, botón Reset), marcadores dinámicos y leyenda según color de acento. |
| Unificación de controles, ancho homologado y Ruleta (`CountryExplorer.tsx`, `RegionalExplorer.tsx`, `DestinationRouletteModal.tsx`) | **Implementado** | Selector `[ Mapa \| Cuadrícula ]` flotando en `top-4 left-4` sobre el mapa en ambas vistas; panel lateral derecho homologado (`md:w-[365px] lg:w-[410px] xl:w-[430px]`) sin saltos visuales; buscador, filtros debajo del contador y botón único de Ruleta. |
| Vista de Cuadrícula con tarjetas fotográficas (`PassportVisualCard.tsx`) | **Implementado** | Tarjetas verticales `rounded-3xl` con foto completa, difuminado cálido inferior y fallback editorial `.passport-card-fallback` para departamentos y municipios sin foto. |
| Múltiples visitas por municipio y detalle en 5 pestañas (`MunicipalityDetail.tsx`) | **Implementado** | Flujo completo: Estado Hogar, 0 visitas, 1 visita y 2+ visitas (franja horizontal de vistas previas + 5 pestañas: `Resumen`, `Finanzas`, `Experiencia`, `Ruta y clima`, `Fotos`) + exportación PDF e Historia PNG. *(Faltan campos `EndDate` y `Accommodation` del RF-08).* |
| Estado especial de municipio marcado como "Casa" (`GeoController`, `MunicipalityDetail.tsx`, `PassportStamp.tsx`) | **Implementado** | Endpoints `PUT /api/geo/home/{municipalityId}` y `DELETE /api/geo/home`. Cuando `isHome === true`, conserva el encabezado y el sello circular punteado de residencia, oculta pestañas/recuadros/botones turísticos y muestra la tarjeta cálida `"Estás en casa"` con botón para cambiar hogar. |
| Clima histórico automático (Open-Meteo) y piso térmico (`weather.ts`, `VisitRouteWeatherTab.tsx`) | **Parcial** | **Ya funciona en frontend** contra Open-Meteo (`archive` y `forecast`), con caché en memoria/`sessionStorage`, elevación, sugerencia automática de piso térmico y guardado de `ClimateFeeling` y `ClimateNotes` en BD. **Falta** proxy backend `GET /api/weather/historical` y persistir `WeatherAvgTempC` / `WeatherCondition` en `Trips`. |
| Tarjeta unificada de gastos y Experiencia (`VisitExpensesTab.tsx`, `VisitExperienceTab.tsx`) | **Implementado** | Tarjeta única de finanzas con categorías fijas y personalizadas + cálculo en tiempo real; pestaña de Experiencia con separación clara de Anécdotas/Historia, Gastronomía (`FavoriteDish` + `FoodReview`) y Recomendaciones (`DoNotForgetNotes`). |
| Muro de Recuerdos en 1 fila con botón `+N` y subida a S3 (`MemoriesWall.tsx`, `MemoriesController`, `S3PhotoStorage.cs`) | **Implementado** | Fotos agrupadas por visita en una sola fila de 4 columnas (`grid-cols-2 sm:grid-cols-4`), botón `+N` sobre la 4.ª foto con modal de galería completa (`#visit-gallery-modal`) y Lightbox; almacenamiento S3 privado con URLs prefirmadas. *(Pendiente: compresión WebP en cliente y alinear límite backend de 8 MB a 5 MB).* |
| Zona de Reportes (`ReportsController`, `TravelReports.tsx`) | **Implementado** | Endpoint `GET /api/reports/summary` y vista completa con gasto total, gráficos por categoría, desglose por departamento, avance de municipios visitados/pendientes y exportación a Excel (`.xlsx`). |
| Aviso de falta de conexión con el servidor (`ConnectionBanner.tsx`, `HealthController`, `api.ts`) | **Implementado** | Banner fijo superior para pérdida de conexión, cambios pendientes en sincronización y errores; `purgeLegacyStorage()` elimina datos viejos en `localStorage`. |
| PWA instalable y modo offline (`vite.config.ts`, `usePwaInstall.ts`, `AppNavbar.tsx`) | **Parcial** | **PWA instalable implementada** con `vite-plugin-pwa`, Web App Manifest, íconos Android/iOS y caché Workbox (`StaleWhileRevalidate` 7d para `/api/geo`, `NetworkOnly` para `/api/auth`). **Pendiente (Fase 2):** cola persistente de borradores offline en IndexedDB al recargar sin señal. |

### 3.3. Decisiones Abiertas (D-01 a D-09) — Resolución Verificada

| ID | Tema | Estado | Resolución confirmada en el código |
| --- | --- | --- | --- |
| **D-01** | Proveedor de almacenamiento | **Resuelto** | **Neon Object Storage (S3-compatible)** configurado bajo la sección `Storage:*` (`ServiceUrl`, `Region`, `Bucket`, `AccessKey`, `SecretKey`, `UrlExpiryMinutes`), con fallback automático a `LocalPhotoStorage` (`/uploads`). |
| **D-02** | Tipo de clave primaria | **Resuelto** | `Guid` (`uuid`) para `ApplicationUser`, `TripEntry`, `ExpenseLog` y `TripPhoto`; `string` (slug, ej. `"quindio"`) para `Department`; `string(5)` (código DIVIPOLA, ej. `"05001"`) para `Municipality`. |
| **D-03** | Campos del MER | **Resuelto** | `TripEntry` usa `Label` (en lugar de `Title`), `TripDate` (sin `EndDate` ni `UpdatedAt`); `ExpenseLog` usa `AmountCop`, `Date` y `Notes`. *(Ver sección 12 para decidir si se agregan `EndDate` y `Accommodation`).* |
| **D-04** | Marca Casa | **Resuelto** | Se implementó como FK nullable `ApplicationUser.HomeMunicipalityId` (`OnDelete(SetNull)`) + endpoints `PUT /api/geo/home/{municipalityId}` y `DELETE /api/geo/home` (sin tabla intermedia `UserMunicipalityStatus`). |
| **D-05** | Estado Visitado | **Resuelto** | Derivado dinámicamente en SQL (`m.Id == homeId \|\| m.TripEntries.Any(t => t.UserId == userId)`). Al eliminar la última visita, el municipio vuelve automáticamente a `Pendiente` (excepto si es `Casa`). |
| **D-06** | Fuente cartográfica | **Resuelto** | Polígonos SVG departamentales en `src/data/colombiaDepartamentos.json` (`ColombiaInteractiveSvgMap.tsx`) y coordenadas DIVIPOLA en `backend/ColombiaTravel.Api/Data/Seed/municipalities.json` + `src/data/colombiaData.ts` (Leaflet en `RegionalExplorer.tsx`). |
| **D-07** | Almacenamiento en el navegador | **Resuelto** | `localStorage` almacena exclusivamente `pasaporte.session` (JWT + refresh token) y preferencias visuales (modo claro/oscuro y color de acento). `purgeLegacyStorage()` limpia claves heredadas. |
| **D-08** | Orden de creación de gastos y fotos | **Resuelto** | Flujo en dos pasos orquestado por `TripSync`: crea/actualiza `TripEntry` usando `Guid` generado en cliente (idempotente), luego sincroniza gastos (`POST/PUT/DELETE`) y fotos (`POST/DELETE`). |
| **D-09** | Privacidad de las fotos | **Resuelto** | `S3PhotoStorage` opera sobre bucket privado, guarda únicamente la `key` en BD y emite URLs prefirmadas temporales de 60 minutos en cada consulta (`TripsController` y `MemoriesController`). |

---

## 4. Requerimientos del Sistema

### 4.1. Requerimientos Funcionales (RF)

| ID | Módulo | Requerimiento funcional | Prioridad | Estado actual |
| --- | --- | --- | --- | --- |
| **RF-01** | Seguridad | Registro, inicio/cierre de sesión con JWT + refresh token rotativo y bloqueo de rutas privadas para usuarios no autenticados. | Alta | **Implementado** |
| **RF-02** | Exploración | Mapa interactivo de Colombia (33 divisiones con pan/zoom táctil y de escritorio) y 1,122 municipios (Leaflet con marcadores dinámicos), diferenciando visitados, pendientes y hogar. | Alta | **Implementado** |
| **RF-03** | Exploración | Alternar entre vista de Mapa y vista de Cuadrícula fotográfica mediante el control segmentado flotante `[ Mapa \| Cuadrícula ]` en la esquina superior izquierda del mapa. | Alta | **Implementado** |
| **RF-04** | Exploración | Buscador en tiempo real, filtros (`Todos`, `Visitados`, `Pendientes`) debajo del contador y panel lateral de pasaporte abierto con ancho homologado entre vistas. | Alta | **Implementado** |
| **RF-05** | Descubrimiento | Ruleta (*¿A dónde ir hoy?*) con botón único en el panel lateral para elegir aleatoriamente un municipio pendiente del ámbito actual. | Media | **Implementado** |
| **RF-06** | Bitácora | Marcar/quitar un municipio como `Casa` sin crear viaje turístico, mostrando una vista limpia de residencia con sello circular punteado y sin recuadros ni pestañas de visita. | Media | **Implementado** |
| **RF-07** | Bitácora | Crear, editar y eliminar múltiples visitas independientes por municipio, con franja de vistas previas y 5 pestañas (`Resumen`, `Finanzas`, `Experiencia`, `Ruta y clima`, `Fotos`). | Alta | **Implementado** |
| **RF-08** | Bitácora | Capturar fechas (inicio y fin), calificación, hospedaje, gastronomía, anécdotas y recomendaciones (`No olvidar`). | Alta | **Parcial** *(faltan `EndDate` y campo dedicado `Accommodation`)* |
| **RF-09** | Ruta y clima | Registrar medio de transporte, estado de carretera (`Excelente`, `Buena`, `Aceptable`, `Mala`), peajes y observaciones de ruta. | Alta | **Implementado** |
| **RF-10** | Ruta y clima | Consultar clima histórico automático con Open-Meteo por coordenadas y fecha, sugerir piso térmico y registrar percepción personal. | Media | **Parcial** *(opera en frontend; falta proxy backend `GET /api/weather/historical` y persistencia de `WeatherAvgTempC`, `WeatherCondition` y `ThermalFloor` en BD)* |
| **RF-11** | Finanzas | Registrar, editar y eliminar ítems de gasto por visita en categorías fijas (`Comida`, `Transporte`, `Hospedaje`, etc.) y personalizadas. | Alta | **Implementado** |
| **RF-12** | Finanzas | Calcular y consolidar el Gran Total y distribución por categoría en una única tarjeta financiera por visita. | Alta | **Implementado** |
| **RF-13** | Recuerdos | Cargar, visualizar en Lightbox y eliminar fotografías asociadas a una visita con pie de foto (`Caption`), validando formato y peso. | Alta | **Implementado** *(alinear límite backend 8 MB → 5 MB)* |
| **RF-14** | Recuerdos | Muro de Recuerdos agrupado por visita en una sola fila de hasta 4 columnas con botón interactivo `+N` y modal de galería completa, filtrable por departamento y búsqueda. | Media | **Implementado** |
| **RF-15** | Estado | Transición automática `Pendiente ↔ Visitado` según visitas registradas o marca `Casa`, recalculando contadores departamentales y nacionales. | Alta | **Implementado** |
| **RF-16** | Reportes | Mostrar gasto total de todos los viajes con desglose por categoría, departamento y viaje, filtros y exportación a Excel (`.xlsx`). | Alta | **Implementado** |
| **RF-17** | Reportes | Mostrar por departamento los municipios visitados, pendientes y porcentaje de avance. | Alta | **Implementado** |
| **RF-18** | Conectividad | Mostrar aviso visible cuando no hay conexión con el servidor sin usar `localStorage` como almacén de bitácora. | Media | **Implementado** |
| **RF-19** | Personalización *(nuevo)* | Alternar entre Modo Claro (estética beige/crema) y Modo Oscuro de forma sincronizada en toda la app (incluyendo Login) y personalizar el color de acento/sombreado del mapa. | Media | **Implementado** |
| **RF-20** | PWA *(nuevo)* | Permitir instalar la aplicación como PWA en Android, iOS y escritorio (Chrome/Edge) con manifiesto, íconos y caché de interfaz y catálogo geográfico. | Media | **Implementado** |

### 4.2. Requerimientos No Funcionales (RNF)

| ID | Atributo | Estado actual | Notas de auditoría |
| --- | --- | --- | --- |
| **RNF-01** | Rendimiento (< 300 ms en mapas) | **Implementado** | Consultas SQL proyectadas (`AsNoTracking` + agregación única en `GetDepartmentsForUserAsync`) y mapa SVG GPU en cliente. |
| **RNF-02** | PWA y modo offline (Fase 2) | **Parcial** | PWA instalable y Service Worker Workbox implementados; falta cola persistente de borradores offline en IndexedDB. |
| **RNF-03** | Seguridad (BCrypt, JWT, CORS) | **Parcial** | BCrypt + JWT + Refresh Token implementados; falta restringir `Cors:Origins` en producción (hoy es `["*"]` en `appsettings.json`) y agregar rate limiting en login. |
| **RNF-04** | Usabilidad y responsividad | **Implementado** | Diseño responsivo completo, controles unificados (`top-4 left-4`), ancho homologado del panel derecho y soporte táctil en mapa. |
| **RNF-05** | Optimización multimedia (5 MB, formatos, lazy loading) | **Parcial** | Formatos validados y `loading="lazy"` aplicado; falta compresión/redimensionado WebP en cliente (P-06) y bajar `MaxPhotoBytes` en backend de 8 MB a 5 MB. |
| **RNF-06** | Resiliencia Open-Meteo | **Implementado (cliente)** | En `weather.ts` las fallas o fechas futuras no bloquean el guardado; timeout actual es 8 s en cliente (SRS sugería 3 s desde backend). |
| **RNF-07** | Integridad de datos en cascada | **Implementado** | `DeleteBehavior.Cascade` en `Trips → Expenses` y `Trips → Photos`, más eliminación de archivos en `IPhotoStorage`. |
| **RNF-08** | Escalabilidad multimedia (S3) | **Implementado** | `S3PhotoStorage` almacena binarios en bucket privado Neon Object Storage y solo persiste la llave en BD. |
| **RNF-09** | Mantenibilidad y Swagger | **Parcial** | Swagger/OpenAPI activo y código limpio; faltan proyecto de pruebas unitarias (`dotnet test`) y `ProblemDetails` estandarizado. |
| **RNF-10** | Privacidad y aislamiento por usuario | **Implementado** | Todas las consultas filtran por `CurrentUserId` (`MyTrips()`) y las fotos S3 usan URLs prefirmadas temporales. |
| **RNF-11** | Persistencia en servidor | **Implementado** | Toda la bitácora persiste en PostgreSQL; `localStorage` solo guarda sesión y preferencias de tema/color. |

---

## 5. Épicas, Historias de Usuario y Criterios de Aceptación

- **Épica 0: Acceso, Seguridad y Conectividad**
  - **HU-00 (Implementada):** Registro, login 3D en pasaporte físico, refresh token automático y protección de rutas.
  - **HU-08 (Implementada):** Aviso superior de desconexión (`ConnectionBanner`), reintento automático y limpieza de `localStorage` heredado.
- **Épica 1: Exploración, Estética Editorial y Descubrimiento**
  - **HU-01 (Implementada):** Mapa nacional SVG con pan/zoom táctil, mapa departamental Leaflet con marcadores dinámicos, control `[ Mapa | Cuadrícula ]` flotante en `top-4 left-4`, vista de cuadrícula fotográfica con difuminado inferior, buscador, filtros debajo del contador y panel derecho homologado.
  - **HU-02 (Implementada):** Botón único de Ruleta (*¿A dónde ir?*) en el panel lateral para elegir un municipio pendiente.
- **Épica 2: Bitácora Municipal, Residencia (`Casa`), Ruta y Clima**
  - **HU-03 (Implementada):** Flujo de estados en `MunicipalityDetail`: Estado Hogar (`"Estás en casa"` con sello punteado de residencia y sin pestañas de visita), 0 visitas, 1 visita y 2+ visitas con franja de vistas previas y 5 pestañas.
  - **HU-04 (Parcial — operativa en cliente):** Ruta, transporte, peajes, clima histórico Open-Meteo (cliente), piso térmico sugerido/percibido, gastronomía, anécdotas y recomendaciones (`No olvidar`). Faltan `EndDate`, `Accommodation` y persistencia backend del clima histórico.
- **Épica 3: Trazabilidad Financiera y Muro de Recuerdos**
  - **HU-05 (Implementada):** Tarjeta unificada de finanzas con categorías fijas/personalizadas y cálculo instantáneo.
  - **HU-06 (Implementada):** Muro de Recuerdos agrupado por visita en una sola fila de 4 fotos con botón `+N` y modal de galería completa + Lightbox.
- **Épica 4: Reportes**
  - **HU-07 (Implementada):** Consolidado financiero total, por categoría, por departamento, avance de municipios faltantes por departamento y exportación a Excel (`.xlsx`).

---

## 6. Casos de Uso (Estado Actualizado)

| Caso de Uso | Estado | Implementación real |
| --- | --- | --- |
| **CU-00** Autenticar usuario | **Implementado** | `AuthScreen.tsx` + `AuthController` (`register`, `login`, `refresh`, `logout`, `me`). |
| **CU-01** Explorar y filtrar territorio | **Implementado** | `CountryExplorer.tsx`, `ColombiaInteractiveSvgMap.tsx`, `RegionalExplorer.tsx`, `PassportVisualCard.tsx`. |
| **CU-02** Seleccionar destino con la Ruleta | **Implementado** | `DestinationRouletteModal.tsx` (resuelto en cliente sobre los municipios pendientes del contexto actual). |
| **CU-03** Registrar o gestionar múltiples visitas / Casa | **Implementado** | `MunicipalityDetail.tsx` + `TripsController` + `GeoController` (`SetHome` / `ClearHome`) + `TripSync`. |
| **CU-04** Consultar clima histórico | **Parcial** | Operativo en frontend (`weather.ts` + `useTripWeather.ts` + `VisitRouteWeatherTab.tsx`); falta proxy backend y almacenamiento de temperatura/condición histórica. |
| **CU-05** Registrar y consolidar gastos | **Implementado** | `VisitExpensesTab.tsx` + `TripsController` (`AddExpense`, `UpdateExpense`, `DeleteExpense`). |
| **CU-06** Administrar galería y Muro de Recuerdos | **Implementado** | `VisitPhotosTab.tsx`, `MemoriesWall.tsx`, `TripsController` (`UploadPhoto`, `DeletePhoto`), `MemoriesController`, `S3PhotoStorage`. |
| **CU-07** Consultar reportes | **Implementado** | `TravelReports.tsx` + `ReportsController` (`GET /api/reports/summary`) + exportación `.xlsx`. |

---

## 7. Arquitectura de Software (Real Implementada)

```mermaid
flowchart LR
  subgraph Client["Navegador / PWA (React 19 + TypeScript + Vite 6 + Tailwind 4)"]
    UI["Vistas: AuthScreen 3D · CountryExplorer · RegionalExplorer · MunicipalityDetail · MemoriesWall · TravelReports"]
    Sync["TripSync + api.ts (JWT + Refresh + Health)"]
    SW["Service Worker Workbox (vite-plugin-pwa)"]
    WeatherClient["weather.ts (Open-Meteo directo)"]
  end

  subgraph Backend["API REST ASP.NET Core (.NET 10.0)"]
    Controllers["Controladores: Auth · Geo · Trips · Memories · Reports · Health"]
    Services["TokenService (JWT+SHA256) · BCrypt · IPhotoStorage (S3 / Local)"]
    EF["Entity Framework Core + DbSeeder (DIVIPOLA)"]
  end

  DB[("PostgreSQL (Neon)")]
  S3[("Neon Object Storage (S3 Privado + URLs Prefirmadas)")]
  OM["Open-Meteo API (archive / forecast)"]

  UI --> Sync
  UI --> WeatherClient
  UI -.-> SW
  Sync -->|"HTTPS + Bearer JWT"| Controllers
  Controllers --> Services
  Controllers --> EF
  EF --> DB
  Services -->|"PutObject / DeleteObject / PreSignedURL"| S3
  WeatherClient -->|"HTTPS GET (actual)"| OM
```

> **Nota arquitectónica:** En la implementación actual, `weather.ts` consulta Open-Meteo directamente desde el navegador (con caché en memoria y `sessionStorage`), mientras que el SRS original proponía consultar Open-Meteo desde el backend (`GET /api/weather/historical`).

---

## 8. Modelo Entidad-Relación (MER) y Diccionario de Datos Real

El siguiente MER refleja exactamente las entidades de Entity Framework Core en `backend/ColombiaTravel.Api/Models/Entities.cs` y `AppDbContext.cs` (migraciones `InitialCreate` y `AddClimateToTrips`).

```mermaid
erDiagram
  ApplicationUser ||--o{ TripEntry : "registra (Cascade)"
  Municipality ||--o{ ApplicationUser : "es hogar (SetNull)"
  Department ||--|{ Municipality : "contiene (Restrict)"
  Municipality ||--o{ TripEntry : "recibe (Restrict)"
  TripEntry ||--o{ ExpenseLog : "incluye (Cascade)"
  TripEntry ||--o{ TripPhoto : "incluye (Cascade)"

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
  }
  TripEntry {
    uuid Id PK
    varchar MunicipalityId FK
    uuid UserId FK
    date TripDate
    varchar Label
    int Rating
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
    datetime CreatedAt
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
    varchar Caption
    datetime UploadedAt
  }
```

### Diccionario de Datos (Real vs. Campos Pendientes del SRS)
- **`Users` (`ApplicationUser`):** `Id (uuid PK)`, `Name (varchar 100)`, `Email (varchar 150 UK)`, `PasswordHash`, `RefreshTokenHash (index)`, `RefreshTokenExpiryTime`, `HomeMunicipalityId (FK -> Municipalities.Id, SetNull)`, `CreatedAt`.
- **`Departments` (`Department`):** `Id (string PK, slug)`, `Code (varchar 2 UK)`, `Name`, `Capital`, `Latitude`, `Longitude`, `TotalMunicipalities`, `Description`.
- **`Municipalities` (`Municipality`):** `Id (varchar 5 PK, código DIVIPOLA)`, `Name (varchar 150)`, `DepartmentId (FK)`, `Latitude`, `Longitude`. *(Pendiente si se decide incorporar: `ThermalFloor`).*
- **`TripEntries` (`TripEntry`):** `Id (uuid PK)`, `MunicipalityId (FK)`, `UserId (FK)`, `TripDate (date)`, `Label (varchar 100)`, `Rating (1..5)`, `Summary`, `FoodReview`, `FavoriteDish`, `DoNotForgetNotes`, `TransportMode`, `RoadCondition`, `TransportNotes`, `TollCount`, `ClimateFeeling (varchar 20)`, `ClimateNotes (varchar 1000)`, `CreatedAt`. *(Pendientes si se deciden incorporar: `EndDate`, `Accommodation`, `WeatherAvgTempC`, `WeatherCondition`, `UpdatedAt`).*
- **`Expenses` (`ExpenseLog`):** `Id (uuid PK)`, `TripEntryId (FK Cascade)`, `Category (varchar 50)`, `AmountCop (numeric 18,2)`, `Date (date)`, `Notes (varchar 500)`.
- **`TripPhotos` (`TripPhoto`):** `Id (uuid PK)`, `TripEntryId (FK Cascade)`, `Url (varchar 500 — almacena la S3 Key o ruta local)`, `Caption (varchar 255)`, `UploadedAt`.

---

## 9. Especificación de Endpoints (Contrato de API REST Real)

- **URL base local:** `https://localhost:7080/api` (configurable vía `VITE_API_URL`) · Swagger en `/swagger`.
- **Encabezados:** `Authorization: Bearer <jwt_token>` en rutas protegidas y `ngrok-skip-browser-warning: true` en desarrollo con ngrok.

| Módulo | Método | Ruta real | Auth | Estado | Descripción |
| --- | --- | --- | --- | --- | --- |
| Health | `GET` | `/api/health` | Pública | **Implementado** | Verifica disponibilidad del servidor para `ConnectionBanner`. |
| Auth | `POST` | `/api/auth/register` | Pública | **Implementado** | Registra usuario (BCrypt) y emite `Token` + `RefreshToken`. |
| Auth | `POST` | `/api/auth/login` | Pública | **Implementado** | Valida credenciales y emite `Token` + `RefreshToken`. |
| Auth | `POST` | `/api/auth/refresh` | Pública | **Implementado** | Rota el refresh token y emite un nuevo par de tokens. |
| Auth | `POST` | `/api/auth/logout` | JWT | **Implementado** | Revoca el refresh token del usuario actual. |
| Auth | `GET` | `/api/auth/me` | JWT | **Implementado** | Retorna perfil del usuario y `homeMunicipalityId`. |
| Geo | `GET` | `/api/geo/departments` | JWT | **Implementado** | Lista los 33 departamentos con progreso del usuario. |
| Geo | `GET` | `/api/geo/departments/{departmentId}/municipalities` | JWT | **Implementado** | Lista municipios con `isVisited`, `isHome` y `tripsCount`. |
| Geo / Casa | `PUT` | `/api/geo/home/{municipalityId}` | JWT | **Implementado** | Marca el municipio hogar del usuario (`204 No Content`). |
| Geo / Casa | `DELETE` | `/api/geo/home` | JWT | **Implementado** | Quita la marca de municipio hogar (`204 No Content`). |
| Trips | `GET` | `/api/trips` | JWT | **Implementado** | Lista todas las visitas del usuario (con gastos y fotos firmadas). |
| Trips | `GET` | `/api/trips/municipality/{municipalityId}` | JWT | **Implementado** | Lista visitas del usuario para un municipio específico. |
| Trips | `GET` | `/api/trips/{id:guid}` | JWT | **Implementado** | Detalle de una visita propia (`TotalSpentCop`, `Expenses`, `Photos`). |
| Trips | `POST` | `/api/trips` | JWT | **Implementado** | Crea visita (idempotente si el front envía `id` GUID). |
| Trips | `PUT` | `/api/trips/{id:guid}` | JWT | **Implementado** | Actualiza los campos escalares de una visita. |
| Trips | `DELETE` | `/api/trips/{id:guid}` | JWT | **Implementado** | Elimina visita, gastos y fotos (BD + S3/disco). |
| Gastos | `POST` | `/api/trips/{id:guid}/expenses` | JWT | **Implementado** | Crea gasto (idempotente por `id` GUID). |
| Gastos | `PUT` | `/api/trips/{id:guid}/expenses/{expenseId:guid}` | JWT | **Implementado** | Actualiza un gasto. |
| Gastos | `DELETE` | `/api/trips/{id:guid}/expenses/{expenseId:guid}` | JWT | **Implementado** | Elimina un gasto. |
| Fotos | `POST` | `/api/trips/{id:guid}/photos` | JWT | **Implementado** | Sube imagen (`multipart/form-data`), guarda en S3/local y retorna URL firmada. |
| Fotos | `DELETE` | `/api/trips/{id:guid}/photos/{photoId:guid}` | JWT | **Implementado** | Elimina foto de BD y de S3/local. |
| Recuerdos | `GET` | `/api/memories?departmentId=&search=` | JWT | **Implementado** | Muro de recuerdos agrupado por visita con filtros. |
| Reportes | `GET` | `/api/reports/summary` | JWT | **Implementado** | Gasto total, por categoría, por departamento y progreso de los 33 departamentos. |
| Clima | `GET` | `/api/weather/historical` | JWT | **Pendiente** | Proxy backend a Open-Meteo (actualmente se consulta desde frontend). |
| Geo | `GET` | `/api/geo/roulette` | JWT | **Opcional / Descartable** | La Ruleta funciona localmente en el frontend sin llamada extra. |
| Reportes | `GET` | `/api/reports/progress` | JWT | **Cubierto por `summary`** | `GET /api/reports/summary` ya entrega la lista completa de departamentos con visitados, restantes y porcentaje. |

---

## 10. Plan de Despliegue y DevOps (Auditoría Real)

- **Workflows existentes en `.github/workflows/`:**
  - `deploy-pages.yml`: despliega el bundle estático de producción a **GitHub Pages** en cada push a `main` con `VITE_API_URL` y `VITE_BASE`.
  - `ci.yml`: **requiere actualización** — actualmente apunta a `.NET 8.0.x` (el proyecto ya usa `.NET 10.0`), nombra el job como `frontend-vue` (herencia de la carpeta legada `src/vue-pinia/`) y ejecuta `npm run lint || true` (no bloquea ante errores de tipos ni ejecuta `dotnet test`).
- **Variables de entorno reales del backend:** `ConnectionStrings__DefaultConnection`, `Jwt__Key`, `Jwt__Issuer`, `Jwt__Audience`, `Storage__ServiceUrl`, `Storage__Region`, `Storage__Bucket`, `Storage__AccessKey`, `Storage__SecretKey`, `Storage__UrlExpiryMinutes`, `Cors__Origins__0`.
- **Pendientes de infraestructura/operación:**
  - Crear `Dockerfile` para el backend .NET 10.
  - Configurar `appsettings.Production.json` restringiendo `Cors:Origins` al dominio oficial (actualmente `appsettings.json` tiene `["*"]`).
  - Incorporar logging estructurado (`Serilog`) y monitoreo externo (`UptimeRobot`).

---

## 11. Matriz de Trazabilidad Actualizada

| Objetivo específico | RF | Épica / HU | CU | Estado actual | Prueba QA |
| --- | --- | --- | --- | --- | --- |
| Seguridad y sesión | RF-01 | Épica 0 / HU-00 | CU-00 | **Implementado** | Pendiente |
| Conectividad y aviso offline | RF-18 | Épica 0 / HU-08 | CU-03 | **Implementado** | Pendiente |
| OE-1: Mapa, cuadrícula y avance | RF-02, RF-03, RF-04, RF-15, RF-19 | Épica 1 / HU-01 | CU-01 | **Implementado** | Pendiente |
| OE-1: Ruleta de destinos | RF-05 | Épica 1 / HU-02 | CU-02 | **Implementado** | Pendiente |
| OE-2: Multivisita y marca `Casa` | RF-06, RF-07, RF-08 | Épica 2 / HU-03 | CU-03 | **Implementado** *(RF-08 parcial: faltan `EndDate` y `Accommodation`)* | Pendiente |
| OE-2: Ruta, gastronomía y anécdotas | RF-08, RF-09 | Épica 2 / HU-04 | CU-03 | **Implementado** | Pendiente |
| OE-5: Clima histórico y piso térmico | RF-10 | Épica 2 / HU-04 | CU-04 | **Parcial** *(opera en frontend; falta proxy/BD)* | Pendiente |
| OE-3: Finanzas por categorías | RF-11, RF-12 | Épica 3 / HU-05 | CU-05 | **Implementado** | Pendiente |
| OE-4: Galería y Muro de Recuerdos | RF-13, RF-14 | Épica 3 / HU-06 | CU-06 | **Implementado** | Pendiente |
| OE-6: Reportes y avance | RF-16, RF-17 | Épica 4 / HU-07 | CU-07 | **Implementado** | Pendiente |
| Instalabilidad móvil y escritorio | RF-20 / RNF-02 | Transversal | — | **Parcial** *(PWA lista; falta cola IndexedDB)* | Pendiente |

---

## 12. Análisis de Brechas y Propuestas de Mejora

### 12.1. Estado de Propuestas (P-01 a P-12)

| ID | Propuesta | Estado real | Esfuerzo restante |
| --- | --- | --- | --- |
| **P-01** | Reportes ampliados (costo/día, costo/persona, gráfico mensual) | **Pendiente** *(ya existe exportación `.xlsx`)* | Medio |
| **P-02** | Presupuesto planeado frente a real | **Pendiente** | Bajo |
| **P-03** | Lista de deseos (`Quiero ir`) y prioridad en Ruleta | **Pendiente** | Bajo–Medio |
| **P-04** | Sellos e hitos globales del pasaporte (10/50 municipios, depto completo) | **Parcial** *(ya existe `PassportStamp` por municipio/casa)* | Bajo |
| **P-05** | Piso térmico precalculado por altitud en `municipalities.json` | **Parcial** *(hoy se calcula en vivo con Open-Meteo)* | Bajo |
| **P-06** | Compresión y conversión a WebP en el cliente (eliminando EXIF) | **Pendiente** | Bajo |
| **P-07** | Fotos privadas con URL prefirmadas | **Implementado** (`S3PhotoStorage.cs`, 60 min) | — |
| **P-08** | Endurecimiento de sesión (JWT + refresh + 401 global + rate limiting) | **Parcial** *(JWT + refresh + 401 listos; falta rate limiter de login en backend)* | Bajo |
| **P-09** | Contrato `ProblemDetails` y paginación en `GET /api/trips` | **Pendiente** | Medio |
| **P-10** | Exportar bitácora completa (JSON/PDF global) y eliminar cuenta (Ley 1581) | **Parcial** *(existe PDF por visita y Excel; falta JSON global y eliminar cuenta)* | Medio |
| **P-11** | Bitácora familiar compartida (grupos y roles) | **Pendiente** | Alto |
| **P-12** | Etiquetas de viaje y compañeros de viaje | **Pendiente** | Bajo–Medio |

---

## 13. Anexos y Entregables de Cierre

- **13.1. Plan y matriz de casos de prueba (QA):** **Pendiente.** Requiere pruebas automatizadas (`dotnet test`, pruebas de integración y verificación de flujo en frontend) y diligenciar la columna QA de la sección 11.
- **13.2. Manual de instalación (`README.md` y `backend/README.md`) y manual de usuario:** **Pendiente.** *(Nota: `Program.cs` ya hace referencia a `backend/README.md`, pero el archivo aún no existe en el repositorio).*
- **13.3. Guía de estilos UI/UX y sistema de diseño:** **Pendiente como documento independiente** (ya materializada en código con la paleta editorial cálida beige/crema `#F8F4ED`/`#FAF7F2`, pasaporte físico vinotinto `#2D0C15`, soporte Modo Claro/Oscuro sincronizado, acento dinámico por defecto Rosa Pastel `#EFA3B5` y tipografías `Marcellus` + `Plus Jakarta Sans` + `IBM Plex Mono`).
