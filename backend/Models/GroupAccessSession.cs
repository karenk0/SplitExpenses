namespace SplitExpenses.Api.Models;

// A short-lived permission to open one group. The raw token stays in a browser cookie.
public class GroupAccessSession
{
    public int Id { get; set; }
    public int ExpenseGroupId { get; set; }
    public string TokenHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
}
