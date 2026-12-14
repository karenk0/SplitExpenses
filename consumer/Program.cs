using Confluent.Kafka;
using System.Text.Json;

using var consumer = new ConsumerBuilder<Ignore, string>(new ConsumerConfig
{
    BootstrapServers = Environment.GetEnvironmentVariable("KAFKA_SERVER") ?? "kafka:9092",
    GroupId = "expense-notifications",
    AutoOffsetReset = AutoOffsetReset.Earliest,
    AllowAutoCreateTopics = true
}).Build();

consumer.Subscribe("expenses");
while (true)
{
    try
    {
        var message = consumer.Consume();
        using var data = JsonDocument.Parse(message.Message.Value);
        var id = data.RootElement.GetProperty("expenseId").GetInt32();
        var amount = data.RootElement.GetProperty("Amount").GetDecimal();
        Console.WriteLine($"Notification: expense #{id} added: {amount} AMD");
    }
    catch (ConsumeException ex)
    {
        Console.WriteLine(ex.Error.Reason);
        Thread.Sleep(1000);
    }
}
