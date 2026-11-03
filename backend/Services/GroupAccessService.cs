using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using SplitExpenses.Api.Data;
using SplitExpenses.Api.Models;

namespace SplitExpenses.Api.Services;

// One shared secret per group. No personal accounts; whoever has the code has full access.
public class GroupAccessService
{
    private const string CookieName = "splitexpenses_session";
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static readonly TimeSpan SessionLifetime = TimeSpan.FromDays(7);
    private readonly AppDbContext _db;

    public GroupAccessService(AppDbContext db) => _db = db;

    public (string Code, string Hash) GenerateCode()
    {
        var chars = Enumerable.Range(0, 16)
            .Select(_ => Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)])
            .ToArray();
        var compact = new string(chars);
        return (string.Join("-", Enumerable.Range(0, 4).Select(i => compact.Substring(i * 4, 4))), Hash(compact));
    }

    public async Task<int?> FindGroupByCodeAsync(string? code)
    {
        var compact = (code ?? "").Trim().Replace("-", "").Replace(" ", "").ToUpperInvariant();
        if (compact.Length != 16 || compact.Any(c => !Alphabet.Contains(c))) return null;
        return await _db.Groups
            .Where(g => g.AccessCodeHash == Hash(compact))
            .Select(g => (int?)g.Id)
            .FirstOrDefaultAsync();
    }

    public async Task SignInAsync(HttpContext http, int groupId)
    {
        await SignOutAsync(http);
        string token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        _db.GroupAccessSessions.Add(new GroupAccessSession
        {
            ExpenseGroupId = groupId,
            TokenHash = Hash(token),
            ExpiresAt = DateTime.UtcNow.Add(SessionLifetime)
        });
        await _db.SaveChangesAsync();
        http.Response.Cookies.Append(CookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = http.Request.IsHttps, // localhost HTTP only; use HTTPS when deployed
            SameSite = SameSiteMode.Strict,
            Expires = DateTimeOffset.UtcNow.Add(SessionLifetime),
            Path = "/api"
        });
    }

    public async Task<int?> GetCurrentGroupIdAsync(HttpContext http)
    {
        if (!http.Request.Cookies.TryGetValue(CookieName, out var token) ||
            string.IsNullOrWhiteSpace(token) || token.Length != 64)
            return null;

        return await _db.GroupAccessSessions
            .Where(s => s.TokenHash == Hash(token) && s.ExpiresAt > DateTime.UtcNow)
            .Select(s => (int?)s.ExpenseGroupId)
            .FirstOrDefaultAsync();
    }

    public async Task SignOutAsync(HttpContext http)
    {
        if (http.Request.Cookies.TryGetValue(CookieName, out var token) && token.Length == 64)
        {
            var hashed = Hash(token);
            var oldSessions = await _db.GroupAccessSessions
                .Where(s => s.TokenHash == hashed).ToListAsync();
            _db.GroupAccessSessions.RemoveRange(oldSessions);
            if (oldSessions.Count > 0) await _db.SaveChangesAsync();
        }
        http.Response.Cookies.Delete(CookieName, new CookieOptions { Path = "/api" });
    }

    private static string Hash(string value) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value))).ToLowerInvariant();
}
