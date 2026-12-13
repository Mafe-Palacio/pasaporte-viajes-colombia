using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace ColombiaTravel.Api.Services;

/// <summary>
/// Manejo centralizado de excepciones no controladas con contrato estándar RFC 7807 (ProblemDetails)
/// y trazabilidad estructurada vía Serilog (P-09 / Secc. 10.5).
/// </summary>
public sealed class GlobalExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GlobalExceptionHandler> _logger;
    private readonly IHostEnvironment _env;
    private readonly IConfiguration _config;

    public GlobalExceptionHandler(
        ILogger<GlobalExceptionHandler> logger,
        IHostEnvironment env,
        IConfiguration config)
    {
        _logger = logger;
        _env = env;
        _config = config;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = httpContext.TraceIdentifier;

        _logger.LogError(
            exception,
            "Error no controlado en {Method} {Path} (TraceId: {TraceId})",
            httpContext.Request.Method,
            httpContext.Request.Path.Value,
            traceId);

        var (status, title, detail) = exception switch
        {
            BadHttpRequestException badReq => (
                badReq.StatusCode,
                "Solicitud inválida",
                badReq.StatusCode == StatusCodes.Status413PayloadTooLarge
                    ? "El archivo enviado supera el límite máximo permitido de 5 MB."
                    : "El cuerpo o los parámetros de la solicitud no tienen el formato esperado."),
            OperationCanceledException => (
                499,
                "Solicitud cancelada",
                "El cliente cerró la conexión antes de completar la operación."),
            _ => (
                StatusCodes.Status500InternalServerError,
                "Error interno del servidor",
                (_env.IsDevelopment() || _config.GetValue<bool>("Diagnostics:ExposeErrorDetails"))
                    ? $"{exception.GetType().Name}: {exception.Message}"
                    : "Ocurrió un error inesperado procesando tu solicitud. Intenta nuevamente.")
        };

        var problem = new ProblemDetails
        {
            Status = status,
            Title = title,
            Detail = detail,
            Instance = httpContext.Request.Path,
            Type = $"https://httpstatuses.com/{status}"
        };
        problem.Extensions["traceId"] = traceId;

        httpContext.Response.StatusCode = status;
        httpContext.Response.ContentType = "application/problem+json";
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true;
    }
}
