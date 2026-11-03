namespace SplitExpenses.Api.Models;

public class ExpenseGroup
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string? AccessCodeHash { get; set; }
    public List<Member> Members { get; set; } = new();
    public List<Expense> Expenses { get; set; } = new();
}
