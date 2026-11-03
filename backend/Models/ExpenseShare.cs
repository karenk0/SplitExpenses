namespace SplitExpenses.Api.Models;

public class ExpenseShare
{
    public int Id { get; set; }
    public int ExpenseId { get; set; }
    public int MemberId { get; set; }
    public Member Member { get; set; } = null!;
    public decimal Amount { get; set; }
}
