namespace SplitExpenses.Api.Dtos;

public record CreateGroupRequest(string Name);
public record JoinGroupRequest(string Code);
public record AddMemberRequest(string Name);
public record AddExpenseRequest(string Description, decimal Amount, int PaidByMemberId);

public record MemberDto(int Id, string Name);
public record ExpenseShareDto(int MemberId, string MemberName, decimal Amount);
public record ExpenseDto(
    int Id, string Description, decimal Amount, string PaidByName,
    DateTime CreatedAt, List<ExpenseShareDto> Shares);
public record BalanceDto(int MemberId, string Name, decimal Paid, decimal Owed, decimal Balance);
public record TransferDto(string From, string To, decimal Amount);
public record GroupDetailsDto(
    int Id, string Name, List<MemberDto> Members, List<ExpenseDto> Expenses,
    decimal TotalExpenses, List<BalanceDto> Balances, List<TransferDto> Transfers);
