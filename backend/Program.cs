using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using SplitExpenses.Api.Data;
using SplitExpenses.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("Default")));
builder.Services.AddScoped<GroupService>();
builder.Services.AddScoped<GroupAccessService>();

// Limit repeated guesses. For this classroom deployment everyone connects via one proxy.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("join", context => RateLimitPartition.GetFixedWindowLimiter(
        "group-code-checks", partitionKey => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 20,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));
});

var app = builder.Build();

// Older versions used EnsureCreated(), not EF migrations. Preserve existing SQL data:
// create missing columns/table without deleting any Docker volumes.
for (int attempt = 1; attempt <= 30; attempt++)
{
    try
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.EnsureCreatedAsync();
        await db.Database.ExecuteSqlRawAsync("""
            IF COL_LENGTH('dbo.Groups', 'AccessCodeHash') IS NULL
                ALTER TABLE dbo.Groups ADD AccessCodeHash nvarchar(64) NULL;
            """);
        // Separate batches: SQL Server must see the new column before compiling CREATE INDEX.
        await db.Database.ExecuteSqlRawAsync("""
            IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.Groups') AND name = N'IX_Groups_AccessCodeHash')
                CREATE UNIQUE INDEX IX_Groups_AccessCodeHash
                    ON dbo.Groups(AccessCodeHash) WHERE AccessCodeHash IS NOT NULL;
            """);
        await db.Database.ExecuteSqlRawAsync("""
            IF OBJECT_ID(N'dbo.GroupAccessSessions', N'U') IS NULL
            BEGIN
                CREATE TABLE dbo.GroupAccessSessions (
                    Id int IDENTITY(1,1) NOT NULL PRIMARY KEY,
                    ExpenseGroupId int NOT NULL,
                    TokenHash nvarchar(64) NOT NULL UNIQUE,
                    ExpiresAt datetime2 NOT NULL,
                    CONSTRAINT FK_GroupAccessSessions_Groups_ExpenseGroupId
                        FOREIGN KEY (ExpenseGroupId) REFERENCES dbo.Groups(Id) ON DELETE CASCADE
                );
            END;
            """);
        break;
    }
    catch (Exception ex) when (attempt < 30)
    {
        Console.WriteLine($"Waiting for SQL Server... attempt {attempt}/30: {ex.Message}");
        await Task.Delay(2000);
    }
}

// An extra browser-side request header prevents cross-site forms from changing data.
// No permissive CORS is enabled. All UI API requests go through the same Nginx origin.
app.Use(async (http, next) =>
{
    if (http.Request.Path.StartsWithSegments("/api") &&
        !HttpMethods.IsGet(http.Request.Method) &&
        !HttpMethods.IsHead(http.Request.Method) &&
        http.Request.Headers["X-Split-Expenses-Request"] != "1")
    {
        http.Response.StatusCode = StatusCodes.Status403Forbidden;
        return;
    }
    await next();
});

app.UseRouting();
app.UseRateLimiter();
app.MapGet("/api/health", () => Results.Ok(new { status = "ok" }));
app.MapControllers();
app.Run();
