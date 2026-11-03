using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SplitExpenses.Api.Dtos;
using SplitExpenses.Api.Services;

namespace SplitExpenses.Api.Controllers;

[ApiController]
[Route("api/access")]
public class AccessController : ControllerBase
{
    private readonly GroupAccessService _access;

    public AccessController(GroupAccessService access) => _access = access;

    [HttpPost("join")]
    [EnableRateLimiting("join")]
    public async Task<IActionResult> Join(JoinGroupRequest request)
    {
        var groupId = await _access.FindGroupByCodeAsync(request.Code);
        if (groupId is null)
            return Unauthorized(new { message = "Գաղտնի կոդը սխալ է կամ խումբը չի գտնվել։" });

        await _access.SignInAsync(HttpContext, groupId.Value);
        return Ok(new { groupId });
    }

    [HttpGet("session")]
    public async Task<IActionResult> Session()
    {
        var id = await _access.GetCurrentGroupIdAsync(HttpContext);
        return id is null ? Unauthorized(new { message = "Մուտք գործիր խմբի կոդով։" }) : Ok(new { groupId = id });
    }

    [HttpPost("leave")]
    public async Task<IActionResult> Leave()
    {
        await _access.SignOutAsync(HttpContext);
        return Ok(new { message = "Դու դուրս եկար խմբից։" });
    }
}
