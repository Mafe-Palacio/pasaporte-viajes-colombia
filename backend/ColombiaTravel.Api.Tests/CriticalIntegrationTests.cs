using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using ColombiaTravel.Api.Dtos;
using ColombiaTravel.Api.Tests.Infrastructure;
using Microsoft.AspNetCore.Mvc;

namespace ColombiaTravel.Api.Tests;

/// <summary>
/// Suite de pruebas de integración críticas del SRS (CP-01 a CP-07) ejecutadas 100% en memoria
/// sin tocar Neon PostgreSQL ni AWS S3.
/// </summary>
public class CriticalIntegrationTests
{
    private const string MedellinId = "05001"; // Sembrado desde municipalities.json

    // ───────────────────────── CP-01: Autenticación ─────────────────────────

    [Fact(DisplayName = "CP-01: Registro (201), duplicado (409), login exitoso (200) y credenciales inválidas (401)")]
    public async Task CP01_Auth_RegisterDuplicateLoginAndInvalidCredentials()
    {
        await using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClient();

        const string email = "viajera.cp01@example.com";
        const string password = "ClaveSegura2026!";

        // 1. Registro exitoso -> 201 Created con JWT y RefreshToken
        var regRes = await client.PostAsJsonAsync("/api/auth/register", new RegisterRequest
        {
            Name = "Mafe Viajera",
            Email = email,
            Password = password
        });
        Assert.Equal(HttpStatusCode.Created, regRes.StatusCode);
        var regBody = await regRes.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(regBody);
        Assert.False(string.IsNullOrWhiteSpace(regBody!.Token));
        Assert.False(string.IsNullOrWhiteSpace(regBody.RefreshToken));
        Assert.Equal(email, regBody.User.Email);

        // 2. Registro duplicado -> 409 Conflict
        var dupRes = await client.PostAsJsonAsync("/api/auth/register", new RegisterRequest
        {
            Name = "Otra Cuenta",
            Email = email,
            Password = password
        });
        Assert.Equal(HttpStatusCode.Conflict, dupRes.StatusCode);

        // 3. Login exitoso -> 200 OK con JWT válido
        var loginRes = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = email,
            Password = password
        });
        Assert.Equal(HttpStatusCode.OK, loginRes.StatusCode);
        var loginBody = await loginRes.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(loginBody);
        Assert.False(string.IsNullOrWhiteSpace(loginBody!.Token));

        // 4. Credenciales inválidas -> 401 Unauthorized
        var badLoginRes = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = email,
            Password = "ClaveIncorrecta999!"
        });
        Assert.Equal(HttpStatusCode.Unauthorized, badLoginRes.StatusCode);
    }

    // ───────────────────────── CP-02: Rate Limiting (P-08) ─────────────────────────

    [Fact(DisplayName = "CP-02: Rate Limit auth-strict en /api/auth/login devuelve 429 ProblemDetails con Retry-After")]
    public async Task CP02_RateLimit_ExceedingAuthStrictReturns429ProblemDetailsWithRetryAfter()
    {
        await using var factory = new CustomWebApplicationFactory();
        using var client = factory.CreateClient();

        HttpResponseMessage? rateLimitedResponse = null;

        // La política auth-strict permite 10 intentos/min por IP; el intento #11 debe ser rechazado con 429.
        for (var i = 0; i < 12; i++)
        {
            var res = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest
            {
                Email = "noexiste@example.com",
                Password = "WrongPassword123!"
            });

            if (res.StatusCode == HttpStatusCode.TooManyRequests)
            {
                rateLimitedResponse = res;
                break;
            }
        }

        Assert.NotNull(rateLimitedResponse);
        Assert.Equal(HttpStatusCode.TooManyRequests, rateLimitedResponse!.StatusCode);
        Assert.True(
            rateLimitedResponse.Headers.Contains("Retry-After"),
            "La respuesta 429 debe incluir la cabecera Retry-After.");
        Assert.Equal("application/problem+json", rateLimitedResponse.Content.Headers.ContentType?.MediaType);

        var problem = await rateLimitedResponse.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(429, problem!.Status);
        Assert.False(string.IsNullOrWhiteSpace(problem.Detail));
    }

    // ───────────────────────── CP-03: Aislamiento entre usuarios (RNF-10) ─────────────────────────

    [Fact(DisplayName = "CP-03: Aislamiento RNF-10 — Usuario B no puede leer, editar ni eliminar visita de Usuario A")]
    public async Task CP03_Isolation_UserBCannotAccessModifyOrDeleteUserATrip()
    {
        await using var factory = new CustomWebApplicationFactory();
        var (clientA, _) = await factory.CreateAuthenticatedClientAsync("Usuario A", "user.a@example.com");
        var (clientB, _) = await factory.CreateAuthenticatedClientAsync("Usuario B", "user.b@example.com");

        // Usuario A crea una visita
        var createRes = await clientA.PostAsJsonAsync("/api/trips", new TripWriteRequest
        {
            MunicipalityId = MedellinId,
            TripDate = new DateOnly(2025, 6, 10),
            Label = "Viaje privado A",
            Rating = 5,
            TravelersCount = 2
        });
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var created = await createRes.Content.ReadFromJsonAsync<TripDto>();
        Assert.NotNull(created);

        // Usuario B intenta leer -> 403 o 404
        var getRes = await clientB.GetAsync($"/api/trips/{created!.Id}");
        Assert.Contains(getRes.StatusCode, new[] { HttpStatusCode.Forbidden, HttpStatusCode.NotFound });

        // Usuario B intenta editar -> 403 o 404
        var putRes = await clientB.PutAsJsonAsync($"/api/trips/{created.Id}", new TripWriteRequest
        {
            MunicipalityId = MedellinId,
            TripDate = new DateOnly(2025, 6, 10),
            Label = "Intento de modificación indebida",
            Rating = 1,
            TravelersCount = 1
        });
        Assert.Contains(putRes.StatusCode, new[] { HttpStatusCode.Forbidden, HttpStatusCode.NotFound });

        // Usuario B intenta eliminar -> 403 o 404
        var delRes = await clientB.DeleteAsync($"/api/trips/{created.Id}");
        Assert.Contains(delRes.StatusCode, new[] { HttpStatusCode.Forbidden, HttpStatusCode.NotFound });

        // Usuario A conserva su visita intacta
        var verifyRes = await clientA.GetAsync($"/api/trips/{created.Id}");
        Assert.Equal(HttpStatusCode.OK, verifyRes.StatusCode);
        var intact = await verifyRes.Content.ReadFromJsonAsync<TripDto>();
        Assert.Equal("Viaje privado A", intact?.Label);
    }

    // ───────────────────────── CP-04: Validaciones de Visita y Gastos ─────────────────────────

    [Fact(DisplayName = "CP-04: Rechaza EndDate < TripDate (400), gastos <= 0 (400) y actualiza UpdatedAt en PUT")]
    public async Task CP04_TripAndExpenseValidations_AndUpdatedAtTracking()
    {
        await using var factory = new CustomWebApplicationFactory();
        var (client, _) = await factory.CreateAuthenticatedClientAsync("Validador", "cp04@example.com");

        // 1. EndDate < TripDate -> 400 Bad Request
        var invalidDatesRes = await client.PostAsJsonAsync("/api/trips", new TripWriteRequest
        {
            MunicipalityId = MedellinId,
            TripDate = new DateOnly(2025, 8, 15),
            EndDate = new DateOnly(2025, 8, 10),
            Rating = 4,
            TravelersCount = 1
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidDatesRes.StatusCode);

        // 2. Crear visita válida
        var createRes = await client.PostAsJsonAsync("/api/trips", new TripWriteRequest
        {
            MunicipalityId = MedellinId,
            TripDate = new DateOnly(2025, 8, 10),
            EndDate = new DateOnly(2025, 8, 15),
            Accommodation = "Hotel Boutique Laureles",
            Rating = 5,
            TravelersCount = 2
        });
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var created = await createRes.Content.ReadFromJsonAsync<TripDto>();
        Assert.NotNull(created);
        var initialUpdatedAt = created!.UpdatedAt;

        // 3. Rechazar gastos con monto <= 0 (0 y negativo) -> 400 Bad Request
        var zeroExpenseRes = await client.PostAsJsonAsync($"/api/trips/{created.Id}/expenses", new ExpenseWriteRequest
        {
            Category = "Comida",
            AmountCop = 0m,
            Notes = "Monto cero inválido"
        });
        Assert.Equal(HttpStatusCode.BadRequest, zeroExpenseRes.StatusCode);

        var negativeExpenseRes = await client.PostAsJsonAsync($"/api/trips/{created.Id}/expenses", new ExpenseWriteRequest
        {
            Category = "Transporte",
            AmountCop = -15000m,
            Notes = "Monto negativo inválido"
        });
        Assert.Equal(HttpStatusCode.BadRequest, negativeExpenseRes.StatusCode);

        // 4. PUT /api/trips/{id} debe actualizar UpdatedAt
        await Task.Delay(25);
        var updateRes = await client.PutAsJsonAsync($"/api/trips/{created.Id}", new TripWriteRequest
        {
            MunicipalityId = MedellinId,
            TripDate = new DateOnly(2025, 8, 10),
            EndDate = new DateOnly(2025, 8, 16),
            Accommodation = "Hotel Boutique Laureles",
            Summary = "Resumen actualizado en prueba QA",
            Rating = 5,
            TravelersCount = 2
        });
        Assert.Equal(HttpStatusCode.OK, updateRes.StatusCode);
        var updated = await updateRes.Content.ReadFromJsonAsync<TripDto>();
        Assert.NotNull(updated);
        Assert.True(
            updated!.UpdatedAt > initialUpdatedAt,
            $"Se esperaba UpdatedAt ({updated.UpdatedAt:O}) > inicial ({initialUpdatedAt:O}).");
    }

    // ───────────────────────── CP-05: Paginación (P-09) ─────────────────────────

    [Fact(DisplayName = "CP-05: GET /api/trips entrega cabeceras X-Total-Count/X-Page/X-Page-Size y /paged pagina correctamente")]
    public async Task CP05_Pagination_HeadersAndPagedEndpoint()
    {
        await using var factory = new CustomWebApplicationFactory();
        var (client, _) = await factory.CreateAuthenticatedClientAsync("Paginador", "cp05@example.com");

        for (var i = 1; i <= 3; i++)
        {
            var res = await client.PostAsJsonAsync("/api/trips", new TripWriteRequest
            {
                MunicipalityId = MedellinId,
                TripDate = new DateOnly(2025, i, 10),
                Label = $"Visita {i}",
                Rating = 4,
                TravelersCount = 1
            });
            Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        }

        // 1. GET /api/trips con cabeceras de paginación
        var listRes = await client.GetAsync("/api/trips?page=1&pageSize=2");
        Assert.Equal(HttpStatusCode.OK, listRes.StatusCode);
        Assert.Equal("3", listRes.Headers.GetValues("X-Total-Count").Single());
        Assert.Equal("1", listRes.Headers.GetValues("X-Page").Single());
        Assert.Equal("2", listRes.Headers.GetValues("X-Page-Size").Single());
        var page1Items = await listRes.Content.ReadFromJsonAsync<List<TripDto>>();
        Assert.NotNull(page1Items);
        Assert.Equal(2, page1Items!.Count);

        // 2. GET /api/trips/paged página 2 de 2
        var pagedRes = await client.GetAsync("/api/trips/paged?page=2&pageSize=2");
        Assert.Equal(HttpStatusCode.OK, pagedRes.StatusCode);
        var paged = await pagedRes.Content.ReadFromJsonAsync<PagedResult<TripDto>>();
        Assert.NotNull(paged);
        Assert.Equal(3, paged!.TotalCount);
        Assert.Equal(2, paged.Page);
        Assert.Equal(2, paged.PageSize);
        Assert.Equal(2, paged.TotalPages);
        Assert.Single(paged.Items);
    }

    // ───────────────────────── CP-06: Clima y Resiliencia (RNF-06) ─────────────────────────

    [Fact(DisplayName = "CP-06: GET /api/weather/historical retorna 200 OK con weather=null ante fallo/timeout de Open-Meteo")]
    public async Task CP06_Weather_Returns200WithNullWeatherOnUpstreamFailure()
    {
        await using var factory = new CustomWebApplicationFactory();
        var (client, _) = await factory.CreateAuthenticatedClientAsync("Clima QA", "cp06@example.com");

        // 1. Simular fallo/timeout de Open-Meteo -> debe degradar con 200 OK y weather = null (jamás 500)
        factory.WeatherService.SimulateFailureOrTimeout = true;
        var failRes = await client.GetAsync($"/api/weather/historical?municipalityId={MedellinId}&date=2025-05-10");
        Assert.Equal(HttpStatusCode.OK, failRes.StatusCode);

        var failBody = await failRes.Content.ReadFromJsonAsync<HistoricalWeatherResponse>();
        Assert.NotNull(failBody);
        Assert.Equal(MedellinId, failBody!.MunicipalityId);
        Assert.Null(failBody.Weather);
        Assert.False(string.IsNullOrWhiteSpace(failBody.ThermalFloor));

        // 2. Respuesta exitosa de Open-Meteo -> 200 OK con datos históricos completos
        factory.WeatherService.SimulateFailureOrTimeout = false;
        var okRes = await client.GetAsync($"/api/weather/historical?municipalityId={MedellinId}&date=2025-05-10");
        Assert.Equal(HttpStatusCode.OK, okRes.StatusCode);
        var okBody = await okRes.Content.ReadFromJsonAsync<HistoricalWeatherResponse>();
        Assert.NotNull(okBody?.Weather);
        Assert.Equal(21.5m, okBody!.Weather!.WeatherAvgTempC);
    }

    // ───────────────────────── CP-07: Fotos, límite 5 MB y Title/Caption ─────────────────────────

    [Fact(DisplayName = "CP-07: Foto > 5 MB devuelve 413 Payload Too Large y PUT actualiza Title y Caption")]
    public async Task CP07_Photos_RejectsOver5MbWith413_AndUpdatesTitleAndCaption()
    {
        await using var factory = new CustomWebApplicationFactory();
        var (client, _) = await factory.CreateAuthenticatedClientAsync("Fotógrafa QA", "cp07@example.com");

        var createRes = await client.PostAsJsonAsync("/api/trips", new TripWriteRequest
        {
            MunicipalityId = MedellinId,
            TripDate = new DateOnly(2025, 9, 1),
            Rating = 5,
            TravelersCount = 1
        });
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var trip = await createRes.Content.ReadFromJsonAsync<TripDto>();
        Assert.NotNull(trip);

        // 1. Foto > 5 MB -> 413 Payload Too Large
        var oversizedBytes = new byte[(5 * 1024 * 1024) + 1024];
        using (var bigForm = new MultipartFormDataContent())
        {
            var fileContent = new ByteArrayContent(oversizedBytes);
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/webp");
            bigForm.Add(fileContent, "File", "gigante.webp");

            var oversizedRes = await client.PostAsync($"/api/trips/{trip!.Id}/photos", bigForm);
            Assert.Equal(HttpStatusCode.RequestEntityTooLarge, oversizedRes.StatusCode);
        }

        // 2. Foto válida (< 5 MB) -> 200 OK
        PhotoDto? uploaded;
        using (var okForm = new MultipartFormDataContent())
        {
            var validBytes = new byte[] { 0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00 };
            var fileContent = new ByteArrayContent(validBytes);
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/webp");
            okForm.Add(fileContent, "File", "atardecer.webp");
            okForm.Add(new StringContent("Título inicial"), "Title");
            okForm.Add(new StringContent("Descripción inicial"), "Caption");

            var uploadRes = await client.PostAsync($"/api/trips/{trip!.Id}/photos", okForm);
            Assert.Equal(HttpStatusCode.OK, uploadRes.StatusCode);
            uploaded = await uploadRes.Content.ReadFromJsonAsync<PhotoDto>();
        }

        Assert.NotNull(uploaded);
        Assert.Equal("Título inicial", uploaded!.Title);
        Assert.Equal("Descripción inicial", uploaded.Caption);

        // 3. PUT /api/trips/{id}/photos/{photoId} actualiza Title y Caption
        var putRes = await client.PutAsJsonAsync(
            $"/api/trips/{trip.Id}/photos/{uploaded.Id}",
            new PhotoUpdateRequest
            {
                Title = "Mirador de Palmas",
                Caption = "Atardecer inolvidable sobre el valle"
            });
        Assert.Equal(HttpStatusCode.OK, putRes.StatusCode);
        var updatedPhoto = await putRes.Content.ReadFromJsonAsync<PhotoDto>();
        Assert.NotNull(updatedPhoto);
        Assert.Equal("Mirador de Palmas", updatedPhoto!.Title);
        Assert.Equal("Atardecer inolvidable sobre el valle", updatedPhoto.Caption);

        // Confirmar persistencia al consultar la visita
        var reloadRes = await client.GetAsync($"/api/trips/{trip.Id}");
        Assert.Equal(HttpStatusCode.OK, reloadRes.StatusCode);
        var reloadedTrip = await reloadRes.Content.ReadFromJsonAsync<TripDto>();
        var persistedPhoto = Assert.Single(reloadedTrip!.Photos);
        Assert.Equal("Mirador de Palmas", persistedPhoto.Title);
        Assert.Equal("Atardecer inolvidable sobre el valle", persistedPhoto.Caption);
    }
}
