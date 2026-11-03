using Microsoft.EntityFrameworkCore;
using SplitExpenses.Api.Data;
using SplitExpenses.Api.Dtos;
using SplitExpenses.Api.Models;

namespace SplitExpenses.Api.Services;

public class GroupService
{
    private readonly AppDbContext _db;

    public GroupService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<int> CreateGroupAsync(string? name, string accessCodeHash)
    {
        name = CleanName(name);
        var group = new ExpenseGroup { Name = name, AccessCodeHash = accessCodeHash };
        _db.Groups.Add(group);
        await _db.SaveChangesAsync();
        return group.Id;
    }

    public async Task<int> AddMemberAsync(int groupId, string? name)
    {
        name = CleanName(name);
        var group = await _db.Groups.Include(g => g.Members)
            .FirstOrDefaultAsync(g => g.Id == groupId)
            ?? throw new KeyNotFoundException("Խումբը չի գտնվել։");

        if (group.Members.Any(m => m.Name.Equals(name, StringComparison.OrdinalIgnoreCase)))
            throw new ArgumentException("Այս անունով մասնակից արդեն կա խմբում։");

        var member = new Member { ExpenseGroupId = groupId, Name = name };
        _db.Members.Add(member);
        await _db.SaveChangesAsync();
        return member.Id;
    }

    public async Task<int> AddExpenseAsync(int groupId, AddExpenseRequest request)
    {
        var group = await _db.Groups.Include(g => g.Members)
            .FirstOrDefaultAsync(g => g.Id == groupId)
            ?? throw new KeyNotFoundException("Խումբը չի գտնվել։");

        var description = request.Description?.Trim() ?? "";
        if (description.Length is < 1 or > 100)
            throw new ArgumentException("Նշիր ծախսի անվանումը (մինչև 100 նիշ)։");
        if (request.Amount <= 0 || request.Amount > 1_000_000_000m)
            throw new ArgumentException("Գումարը պետք է դրական լինի և չգերազանցի 1 միլիարդ դրամը։");
        if (decimal.Round(request.Amount, 2) != request.Amount)
            throw new ArgumentException("Գումարը կարող է ունենալ առավելագույնը 2 տասնորդական նիշ։");
        if (group.Members.Count < 2)
            throw new ArgumentException("Ծախս ավելացնելու համար պետք է առնվազն 2 մասնակից։");
        if (group.Members.All(m => m.Id != request.PaidByMemberId))
            throw new ArgumentException("Վճարողը պետք է լինի այս խմբի մասնակից։");

        // Keep shares as a snapshot. New members won't owe older expenses.
        var members = group.Members.OrderBy(m => m.Id).ToList();
        long totalCents = (long)(request.Amount * 100m);
        long oneShareCents = totalCents / members.Count;
        long remainder = totalCents % members.Count;

        var expense = new Expense
        {
            ExpenseGroupId = groupId,
            Description = description,
            Amount = request.Amount,
            PaidByMemberId = request.PaidByMemberId,
            Shares = members.Select((member, index) => new ExpenseShare
            {
                MemberId = member.Id,
                Amount = (oneShareCents + (index < remainder ? 1 : 0)) / 100m
            }).ToList()
        };

        _db.Expenses.Add(expense);
        await _db.SaveChangesAsync();
        return expense.Id;
    }

    public async Task<GroupDetailsDto?> GetGroupAsync(int groupId)
    {
        var group = await _db.Groups
            .Include(g => g.Members)
            .Include(g => g.Expenses).ThenInclude(e => e.Shares)
            .AsSplitQuery()
            .AsNoTracking()
            .FirstOrDefaultAsync(g => g.Id == groupId);

        if (group is null) return null;

        var members = group.Members.OrderBy(m => m.Id).ToList();
        var names = members.ToDictionary(m => m.Id, m => m.Name);
        var paid = members.ToDictionary(m => m.Id, _ => 0m);
        var owed = members.ToDictionary(m => m.Id, _ => 0m);

        foreach (var expense in group.Expenses)
        {
            paid[expense.PaidByMemberId] += expense.Amount;
            foreach (var share in expense.Shares)
                owed[share.MemberId] += share.Amount;
        }

        var balances = members.Select(m => new BalanceDto(
            m.Id, m.Name, paid[m.Id], owed[m.Id], paid[m.Id] - owed[m.Id])).ToList();

        var expenses = group.Expenses.OrderByDescending(e => e.CreatedAt).ThenByDescending(e => e.Id)
            .Select(e => new ExpenseDto(
                e.Id, e.Description, e.Amount, names[e.PaidByMemberId], e.CreatedAt,
                e.Shares.OrderBy(s => s.MemberId)
                    .Select(s => new ExpenseShareDto(s.MemberId, names[s.MemberId], s.Amount))
                    .ToList()))
            .ToList();

        return new GroupDetailsDto(
            group.Id, group.Name,
            members.Select(m => new MemberDto(m.Id, m.Name)).ToList(),
            expenses, group.Expenses.Sum(e => e.Amount),
            balances, CalculateTransfers(balances));
    }

    // A positive balance means others owe this person money.
    // A negative balance means this person should pay someone.
    private static List<TransferDto> CalculateTransfers(List<BalanceDto> balances)
    {
        var debtors = balances.Where(b => b.Balance < 0)
            .Select(b => new RemainingAmount(b.Name, -b.Balance)).ToList();
        var creditors = balances.Where(b => b.Balance > 0)
            .Select(b => new RemainingAmount(b.Name, b.Balance)).ToList();

        var transfers = new List<TransferDto>();
        int d = 0, c = 0;

        while (d < debtors.Count && c < creditors.Count)
        {
            decimal amount = Math.Min(debtors[d].Amount, creditors[c].Amount);
            transfers.Add(new TransferDto(debtors[d].Name, creditors[c].Name, amount));
            debtors[d].Amount -= amount;
            creditors[c].Amount -= amount;

            if (debtors[d].Amount == 0) d++;
            if (creditors[c].Amount == 0) c++;
        }

        return transfers;
    }

    private static string CleanName(string? name)
    {
        name = name?.Trim() ?? "";
        if (name.Length is < 1 or > 60)
            throw new ArgumentException("Անունը պետք է ունենա 1–60 նիշ։");
        return name;
    }

    private class RemainingAmount
    {
        public string Name { get; }
        public decimal Amount { get; set; }

        public RemainingAmount(string name, decimal amount)
        {
            Name = name;
            Amount = amount;
        }
    }
}
