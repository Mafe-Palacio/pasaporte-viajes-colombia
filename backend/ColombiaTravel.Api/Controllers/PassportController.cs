using ColombiaTravel.Api.Dtos;
using ColombiaTravel.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ColombiaTravel.Api.Controllers;

[Route("api/passport")]
[Authorize]
public class PassportController : ApiControllerBase
{
    private readonly IPassportMilestoneService _milestones;

    public PassportController(IPassportMilestoneService milestones) => _milestones = milestones;

    /// <summary>
    /// Evalúa y sincroniza el progreso real del usuario contra el catálogo de hitos (PassportMilestones)
    /// y devuelve todos los sellos globales y departamentos completados al 100%.
    /// </summary>
    [HttpGet("milestones")]
    [ProducesResponseType(typeof(PassportMilestonesResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<PassportMilestonesResponse>> GetMilestones(CancellationToken ct)
        => Ok(await _milestones.EvaluateAndSyncAsync(CurrentUserId, ct));

    /// <summary>
    /// Marca como vistos (SeenAt = UtcNow) los sellos recién desbloqueados del usuario para no repetir avisos.
    /// Si stampKeys viene vacío o nulo, marca todos los sellos pendientes del usuario.
    /// </summary>
    [HttpPost("milestones/mark-seen")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> MarkSeen([FromBody] MarkStampsSeenRequest? request, CancellationToken ct)
    {
        await _milestones.MarkSeenAsync(CurrentUserId, request?.StampKeys, ct);
        return NoContent();
    }
}
