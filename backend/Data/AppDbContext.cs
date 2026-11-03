using Microsoft.EntityFrameworkCore;
using SplitExpenses.Api.Models;

namespace SplitExpenses.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<ExpenseGroup> Groups => Set<ExpenseGroup>();
    public DbSet<Member> Members => Set<Member>();
    public DbSet<Expense> Expenses => Set<Expense>();
    public DbSet<ExpenseShare> ExpenseShares => Set<ExpenseShare>();
    public DbSet<GroupAccessSession> GroupAccessSessions => Set<GroupAccessSession>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ExpenseGroup>()
            .Property(x => x.AccessCodeHash).HasMaxLength(64);
        modelBuilder.Entity<GroupAccessSession>()
            .Property(x => x.TokenHash).HasMaxLength(64);
        modelBuilder.Entity<ExpenseGroup>()
            .HasIndex(x => x.AccessCodeHash)
            .IsUnique()
            .HasFilter("[AccessCodeHash] IS NOT NULL");
        modelBuilder.Entity<GroupAccessSession>()
            .HasIndex(x => x.TokenHash)
            .IsUnique();
        modelBuilder.Entity<GroupAccessSession>()
            .HasOne<ExpenseGroup>()
            .WithMany()
            .HasForeignKey(x => x.ExpenseGroupId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Expense>().Property(x => x.Amount).HasPrecision(18, 2);
        modelBuilder.Entity<ExpenseShare>().Property(x => x.Amount).HasPrecision(18, 2);

        // SQL Server does not allow multiple cascading delete paths.
        modelBuilder.Entity<Expense>()
            .HasOne(x => x.PaidBy)
            .WithMany()
            .HasForeignKey(x => x.PaidByMemberId)
            .OnDelete(DeleteBehavior.NoAction);

        modelBuilder.Entity<ExpenseShare>()
            .HasOne(x => x.Member)
            .WithMany()
            .HasForeignKey(x => x.MemberId)
            .OnDelete(DeleteBehavior.NoAction);
    }
}
