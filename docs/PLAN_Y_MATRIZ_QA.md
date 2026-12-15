# Plan de Pruebas y Matriz QA — Pasaporte de Viajes Colombia

Documento oficial de aseguramiento de calidad (Secciones 10.3, 11 y 13.1 del SRS) correspondiente a la suite automatizada de integración y pruebas unitarias críticas del proyecto **Bitácora de Viajes Colombia — *Pasaporte de Viajes***.

| Dato | Detalle |
| --- | --- |
| **Autora / Desarrolladora** | Maria Fernanda Palacio Agudelo |
| **Versión QA** | 1.0 |
| **Fecha de ejecución verificada** | 9 de diciembre de 2026 |
| **Suite Backend** | xUnit (`2.9.3`) + `Microsoft.AspNetCore.Mvc.Testing` (`10.0.*`) + `EF Core InMemory` (`10.0.*`) |
| **Suite Frontend** | Vitest (`5.1.2`) + `jsdom` + `fake-indexeddb` |
| **Aislamiento** | 100 % en memoria — **no toca Neon PostgreSQL ni AWS S3** |

---

## 1. Cómo ejecutar las pruebas

### 1.1. Backend (.NET 10 — xUnit)
Desde la carpeta raíz del proyecto (`pasaporte-viajes-colombia/`):

```powershell
dotnet test backend/ColombiaTravel.sln
```

Para ver el detalle completo caso por caso:

```powershell
dotnet test backend/ColombiaTravel.sln --verbosity normal
```

> **Arquitectura de aislamiento (`CustomWebApplicationFactory`):**
> - Reemplaza PostgreSQL/Neon por `Microsoft.EntityFrameworkCore.InMemory` con nombre único por prueba (sembrando el catálogo oficial DIVIPOLA y etiquetas desde `Data/Seed/*.json`).
> - Reemplaza `IPhotoStorage` por `FakePhotoStorage` en memoria (sin llamadas a AWS S3 ni escritura en disco).
> - Reemplaza `IWeatherService` por `FakeWeatherService` controlable para probar tanto respuestas exitosas como fallos/timeout de Open-Meteo.

### 1.2. Frontend (React + TypeScript — Vitest)
Desde la carpeta raíz del proyecto (`pasaporte-viajes-colombia/`):

```powershell
# Ejecución única (CI / verificación)
npm test

# Modo interactivo en desarrollo
npm run test:watch
```

> **Arquitectura de aislamiento (`vitest.config.ts` + `src/tests/setup.ts`):**
> - Ejecuta sobre entorno `jsdom` con `fake-indexeddb/auto` para probar transacciones reales de IndexedDB sin navegador físico.

---

## 2. Catálogo de Casos de Prueba (`CP-01` a `CP-13`)

### 2.1. Pruebas automatizadas Backend (`backend/ColombiaTravel.Api.Tests/CriticalIntegrationTests.cs`)

| ID | Módulo / Requerimiento | Precondiciones | Escenario de prueba | Resultado esperado | Estado real |
| --- | --- | --- | --- | --- | --- |
| **CP-01** | Seguridad y Auth (`RF-01`, `CU-00`) | BD en memoria limpia, política JWT de pruebas activa. | 1) `POST /api/auth/register` con correo nuevo; 2) repetir registro con mismo correo; 3) `POST /api/auth/login` válido; 4) `POST /api/auth/login` con clave errónea. | `201 Created` con JWT + RefreshToken; `409 Conflict` en duplicado; `200 OK` en login válido; `401 Unauthorized` en credenciales inválidas. | **Aprobado** (`dotnet test`) |
| **CP-02** | Rate Limiting y `ProblemDetails` (`RNF-03`, `P-08`, `P-09`) | Instancia limpia de servidor con política `auth-strict` (10 intentos/min por IP). | Enviar >10 peticiones consecutivas a `POST /api/auth/login`. | A partir del intento 11 responde `429 Too Many Requests`, `Content-Type: application/problem+json`, cuerpo `ProblemDetails` (`status: 429`, `detail` no vacío) y cabecera `Retry-After`. | **Aprobado** (`dotnet test`) |
| **CP-03** | Aislamiento entre usuarios (`RNF-10`, `CU-03`) | Dos cuentas autenticadas independientes (Usuario A y Usuario B). Usuario A crea una visita. | Usuario B intenta `GET`, `PUT` y `DELETE` sobre `/api/trips/{id}` de Usuario A. | Todas las operaciones de Usuario B devuelven `403 Forbidden` o `404 Not Found`; al consultar Usuario A su visita permanece intacta (`200 OK`). | **Aprobado** (`dotnet test`) |
| **CP-04** | Validaciones de Visita, Gastos y `UpdatedAt` (`RF-08`, `RF-11`, `CU-03`, `CU-05`) | Usuario autenticado y municipio DIVIPOLA `05001` sembrado. | 1) Crear visita con `EndDate < TripDate`; 2) crear visita válida y enviar gastos con `AmountCop = 0` y `-15000`; 3) editar visita con `PUT /api/trips/{id}`. | `400 Bad Request` para fechas invertidas y montos `<= 0`; `PUT` responde `200 OK` incrementando `UpdatedAt` respecto a la creación. | **Aprobado** (`dotnet test`) |
| **CP-05** | Paginación en API (`P-09`) | Usuario autenticado con 3 visitas creadas. | Consultar `GET /api/trips?page=1&pageSize=2` y `GET /api/trips/paged?page=2&pageSize=2`. | `GET /api/trips` entrega 2 ítems y cabeceras `X-Total-Count: 3`, `X-Page: 1`, `X-Page-Size: 2`; `/paged` devuelve `items.Count = 1`, `totalCount = 3`, `page = 2`, `totalPages = 2`. | **Aprobado** (`dotnet test`) |
| **CP-06** | Clima histórico y resiliencia (`RF-10`, `RNF-06`, `CU-04`) | Usuario autenticado, `FakeWeatherService` configurado primero en modo fallo/timeout y luego en éxito. | Consultar `GET /api/weather/historical?municipalityId=05001&date=2025-05-10`. | Ante fallo/timeout de Open-Meteo responde `200 OK` con `weather: null` (sin `500`) conservando `thermalFloor`; en éxito retorna `200 OK` con temperatura y condición. | **Aprobado** (`dotnet test`) |
| **CP-07** | Fotos, límite 5 MB y edición de metadatos (`RF-13`, `RNF-05`, `P-06`, `CU-06`) | Usuario autenticado con visita creada y `FakePhotoStorage` activo. | 1) Subir archivo de `5 MB + 1 KB` a `POST /api/trips/{id}/photos`; 2) subir imagen válida `< 5 MB`; 3) actualizar `Title` y `Caption` vía `PUT /api/trips/{id}/photos/{photoId}`. | `413 Payload Too Large` para archivo > 5 MB; `200 OK` en subida válida; `PUT` persiste `Title` y `Caption` verificados al reconsultar la visita. | **Aprobado** (`dotnet test`) |

### 2.2. Pruebas automatizadas Frontend (`src/tests/criticalClient.test.ts`)

| ID | Módulo / Requerimiento | Precondiciones | Escenario de prueba | Resultado esperado | Estado real |
| --- | --- | --- | --- | --- | --- |
| **CP-08** | Cola offline IndexedDB y aislamiento (`RNF-02`, `RNF-10`, `CU-03`) | Entorno `jsdom` con `fake-indexeddb/auto`. | Guardar borradores de visita y marca `Casa` para `user-a` y `user-b`; leer por usuario; ejecutar `clearAllUserDrafts('user-a')`. | Cada usuario solo ve sus borradores; `clearAllUserDrafts('user-a')` elimina todos los borradores de `user-a` sin alterar los de `user-b`. | **Aprobado** (`npm test`) |
| **CP-09** | Detección de conflictos offline (`RNF-02`, `CU-03`) | Borrador local guardado con `baseUpdatedAt` conocido. | Ejecutar `rehydrateDraftsWithServer` con una visita remota que tiene `updatedAt` más reciente y luego con la misma versión base. | Cuando el servidor avanzó, reporta el destino en `conflicts`, mantiene la visita en `pendingUpsertIds` y conserva el contenido local del borrador; sin cambios remotos `conflicts` es vacío. | **Aprobado** (`npm test`) |
| **CP-10** | Validador de fotografías en cliente (`RF-13`, `RNF-05`, `P-06`) | Archivos simulados con MIME inválidos (`application/pdf`, `image/gif`) y archivo > 25 MB. | Invocar `optimizePhotoForUpload(file)` con cada caso inválido. | Rechaza con error descriptivo en español sin subir ni procesar archivos no soportados o sobredimensionados. | **Aprobado** (`npm test`) |
| **CP-11** | Lectura de errores RFC 7807 (`P-09`, `RF-18`) | Respuestas HTTP simuladas `429` y `500` en formato `application/problem+json`, más respuesta `503` texto plano. | Invocar `readError(response)` desde `src/services/api.ts`. | Extrae exactamente `detail` para `429` y `500`, y retorna mensaje seguro `"Error 503 del servidor."` para respuestas no JSON. | **Aprobado** (`npm test`) |

### 2.3. Pruebas manuales visuales, PWA y exportación (`CP-12` y `CP-13`)

| ID | Módulo / Requerimiento | Precondiciones | Escenario de prueba | Resultado esperado | Estado real |
| --- | --- | --- | --- | --- | --- |
| **CP-12** | UI/UX Editorial, Temas, Mapas y Formularios (`RF-02`–`RF-09`, `RF-15`, `RF-19`, `P-04`, `P-12`) | App en ejecución (`http://127.0.0.1:3000`) conectada a la API `.NET 10`. | Verificar pan/zoom en mapa nacional, alternancia `[ Mapa \| Cuadrícula ]`, Modo Claro/Oscuro y cambio de acento (incluyendo Login), vista limpia de `Casa`, sellos grabados en Resumen, calendario + teclado en fechas, auto-captura de compañeros, indicador Bloq Mayús y sellos globales en Reportes. | Renderizado nítido sin solapamientos ni desbordamientos en escritorio y móvil; preferencias sincronizadas globalmente y datos persistidos en Neon. | **Verificado manualmente** (evidencia en navegador) |
| **CP-13** | PWA instalable y exportaciones directas (`RF-16`, `RF-20`, `P-10`) | Build de producción (`npm run build`) generando `dist/manifest.webmanifest` y `dist/sw.js`; visita con foto en S3. | 1) Verificar generación de Service Worker y manifiesto PWA; 2) descargar informe **PDF** de visita (`jsPDF`); 3) descargar **Postal para Historia (9:16)** (`1080×1920` PNG vía Canvas 2D + proxy CORS); 4) descargar copia de seguridad en **Mi Pasaporte** y Excel en **Reportes**. | Archivos `.pdf`, `.png` (`1080×1920` con foto real de S3), `.json` y `.xlsx` descargan directamente sin pestañas emergentes ni bloqueos CORS; manifiesto y SW válidos. | **Verificado manualmente** (evidencia en navegador + build) |

---

## 3. Matriz de Trazabilidad Completa (Con Cobertura QA)

| Objetivo específico | RF / RNF / Propuesta | Épica / HU | Caso de Uso | Estado de implementación | Casos de Prueba (QA) |
| --- | --- | --- | --- | --- | --- |
| Seguridad, sesión y rate limit | RF-01, RNF-03, P-08 | Épica 0 / HU-00 | CU-00 | **Implementado** | **CP-01, CP-02, CP-11** |
| Aislamiento estricto por usuario | RNF-10 | Transversal | CU-00 / CU-03 | **Implementado** | **CP-03, CP-08** |
| Conectividad, PWA y borradores offline | RF-18, RF-20, RNF-02 | Épica 0 / HU-08 | CU-03 | **Implementado** | **CP-08, CP-09, CP-11, CP-13** |
| OE-1: Mapa nacional/departamental, cuadrícula y avance | RF-02, RF-03, RF-04, RF-15, RF-19 | Épica 1 / HU-01 | CU-01 | **Implementado** | **CP-12** |
| OE-1: Ruleta de destinos | RF-05 | Épica 1 / HU-02 | CU-02 | **Implementado** | **CP-12** |
| OE-2: Multivisita, fechas, hospedaje, viajeros y `Casa` | RF-06, RF-07, RF-08, RF-09 | Épica 2 / HU-03 / HU-04 | CU-03 | **Implementado** | **CP-03, CP-04, CP-05, CP-12** |
| OE-5: Clima histórico, resiliencia y piso térmico | RF-10, RNF-06, P-05 | Épica 2 / HU-04 | CU-04 | **Implementado** | **CP-06, CP-12** |
| OE-3: Finanzas por categorías y validación de montos | RF-11, RF-12 | Épica 3 / HU-05 | CU-05 | **Implementado** | **CP-04, CP-13** |
| OE-4: Galería, Muro de Recuerdos, WebP y límite 5 MB | RF-13, RF-14, RNF-05, P-06, P-07 | Épica 3 / HU-06 | CU-06 | **Implementado** | **CP-07, CP-10, CP-12, CP-13** |
| OE-6: Reportes, Excel, PDF e Historia PNG | RF-16, RF-17 | Épica 4 / HU-07 | CU-07 | **Implementado** | **CP-12, CP-13** |
| Sellos globales del pasaporte | P-04 | Extensión Pasaporte | — | **Implementado** | **CP-12** |
| Contrato `ProblemDetails` y paginación | P-09 | Endurecimiento API | — | **Implementado** | **CP-02, CP-05, CP-11** |
| Mi Pasaporte: respaldo, cambio de clave y eliminación | P-10 | Privacidad y Cuenta | — | **Implementado** | **CP-01, CP-13** |
| Etiquetas de viaje y compañeros | P-12 | Extensión Experiencia | — | **Implementado** | **CP-12** |
