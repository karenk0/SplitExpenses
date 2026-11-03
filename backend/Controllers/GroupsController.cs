using Microsoft.AspNetCore.Mvc;
using SplitExpenses.Api.Dtos;
using SplitExpenses.Api.Services;

namespace SplitExpenses.Api.Controllers;

[ApiController]
[Route("api/groups")]
public class GroupsController : ControllerBase
{
    private readonly GroupService _groups;
    private readonly GroupAccessService _access;

    public GroupsController(GroupService groups, GroupAccessService access)
    {
        _groups = groups;
        _access = access;
    }

    [HttpPost]
    public async Task<IActionResult> Create(CreateGroupRequest request)
    {
        try
        {
            var (code, hash) = _access.GenerateCode();
            var id = await _groups.CreateGroupAsync(request.Name, hash);
            await _access.SignInAsync(HttpContext, id);
            // Display only at creation: the raw code is never stored in SQL Server.
            return Ok(new { id, accessCode = code });
        }
        catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
    }

    // No endpoint to list all groups or read by a guessed group ID.
    [HttpGet("current")]
    public async Task<IActionResult> GetCurrent()
    {
        var id = await _access.GetCurrentGroupIdAsync(HttpContext);
        if (id is null) return Unauthorized(new { message = "Խմբի հասանելիությունը բացակայում է։" });
        var group = await _groups.GetGroupAsync(id.Value);
        return group is null ? NotFound(new { message = "Խումբը չի գտնվել։" }) : Ok(group);
    }

    [HttpPost("current/members")]
    public async Task<IActionResult> AddMember(AddMemberRequest request)
    {
        var id = await _access.GetCurrentGroupIdAsync(HttpContext);
        if (id is null) return Unauthorized(new { message = "Մուտք գործիր խմբի կոդով։" });
        try
        {
            return Ok(new { id = await _groups.AddMemberAsync(id.Value, request.Name) });
        }
        catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }

    [HttpPost("current/expenses")]
    public async Task<IActionResult> AddExpense(AddExpenseRequest request)
    {
        var id = await _access.GetCurrentGroupIdAsync(HttpContext);
        if (id is null) return Unauthorized(new { message = "Մուտք գործիր խմբի կոդով։" });
        try
        {
            return Ok(new { id = await _groups.AddExpenseAsync(id.Value, request) });
        }
        catch (ArgumentException ex) { return BadRequest(new { message = ex.Message }); }
        catch (KeyNotFoundException ex) { return NotFound(new { message = ex.Message }); }
    }
}
