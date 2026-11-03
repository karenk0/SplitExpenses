# Ինչպես բացել հին խմբերը նոր գաղտնի կոդով (SSMS)

**Միայն տեղային ուսումնական միջավայրի համար։** Նախկին տարբերակում խմբերը չունեին գաղտնի կոդեր։ V2-ը դրանց հասանելիությունը փակում է՝ մինչ ադմինիստրատորը կոդ սահմանի։ Տվյալները չեն ջնջվում։

1. Նախ գործարկիր V2-ը՝ `docker compose up --build -d`, որ SQL Server-ում ավելացվի `AccessCodeHash` սյունը։
2. Բացիր SSMS։ Server՝ `localhost,14333`, Authentication՝ SQL Server Authentication, login՝ `sa`, password՝ քո Compose-ի `SA_PASSWORD` (եթե չես փոխել՝ `DemoOnly_Str0ng!2026`)։
3. Ընտրիր `SplitExpensesDb` տվյալների բազան և կատարիր այս հարցումը՝

```sql
SELECT Id, Name
FROM dbo.Groups
WHERE AccessCodeHash IS NULL;
```

4. Գտիր անհրաժեշտ հին խմբի `Id`-ն։ Ընտրիր 16 նիշից բաղկացած գաղտնի կոդ՝ **միայն** `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` նշաններով։ Ստորև օրինակը փոխիր քո ընտրած կոդով։
5. Կատարիր՝

```sql
USE SplitExpensesDb;
GO
DECLARE @groupId int = 1;  -- Փոխիր քո խմբի Id-ով
DECLARE @code varchar(19) = 'ABCD-EFGH-JKLM-NPQR';  -- Փոխիր գաղտնի կոդով
DECLARE @compact varchar(16) = REPLACE(UPPER(@code), '-', '');

UPDATE dbo.Groups
SET AccessCodeHash = LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', @compact), 2))
WHERE Id = @groupId AND AccessCodeHash IS NULL;

SELECT @@ROWCOUNT AS UpdatedRows;
```

6. Եթե `UpdatedRows = 1`, բացիր React ծրագիրը և մուտքագրիր այդ կոդը։ **Կոդը պահիր անվտանգ տեղում**։

> Սա ուսուցողական վերականգնում է SQL-ի ադմինիստրատորի միջոցով, ոչ հանրային «մոռացել եմ կոդը» գործառույթ։ Հիշիր՝ դաշտում պահվում է կոդի SHA-256 հեշը, ոչ կոդն ինքնին։ Ավելի լավ է պատահական և չգուշակվող կոդ ընտրել։
