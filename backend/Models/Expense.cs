namespace SplitExpenses.Api.Models;

public class Expense
{
    public int Id { get; set; }
    public int ExpenseGroupId { get; set; }
    public string Description { get; set; } = "";
    public decimal Amount { get; set; }
    public int PaidByMemberId { get; set; }
    public Member PaidBy { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<ExpenseShare> Shares { get; set; } = new();
}
