namespace SplitExpenses.Api.Models;

public class Member
{
    public int Id { get; set; }
    public int ExpenseGroupId { get; set; }
    public string Name { get; set; } = "";
}
