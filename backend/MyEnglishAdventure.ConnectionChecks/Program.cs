using System.Collections;
using System.Data;
using System.Data.Common;
using System.Diagnostics.CodeAnalysis;
using MyEnglishAdventure.Api.Services;

// Dependency-free checks. No configuration, sockets, credentials or real SQL.
var checks = new List<(string Name, Func<Task> Run)>();
void Check(string name, Func<Task> run) => checks.Add((name, run));
void Assert(bool condition) { if (!condition) throw new Exception("Assertion failed"); }
async Task Fails(FakeConnection connection, string? message = null)
{
    Exception? error = null;
    try { await DatabaseSessionInitializer.OpenAndInitializeAsync(connection); }
    catch (Exception ex) { error = ex; }
    Assert(error is not null && connection.WasDisposed);
    if (message is not null) Assert(error!.Message == message);
}

Check("Empty mode", async () => {
    var c = new FakeConnection(); await DatabaseSessionInitializer.OpenAndInitializeAsync(c);
    Assert(c.Modes == "STRICT_TRANS_TABLES" && c.Trace.SequenceEqual(new[] { "open", "read", "set", "read" }) && !c.WasDisposed);
});
Check("Preserve existing modes", async () => {
    var c = new FakeConnection { Modes = "NO_ENGINE_SUBSTITUTION,ERROR_FOR_DIVISION_BY_ZERO" };
    await DatabaseSessionInitializer.OpenAndInitializeAsync(c);
    Assert(c.Modes == "NO_ENGINE_SUBSTITUTION,ERROR_FOR_DIVISION_BY_ZERO,STRICT_TRANS_TABLES");
});
Check("Already strict", async () => {
    var c = new FakeConnection { Modes = "STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION" };
    await DatabaseSessionInitializer.OpenAndInitializeAsync(c);
    Assert(c.SetCalls == 0 && c.ReadCalls == 2);
});
Check("Case insensitive mode", async () => {
    var c = new FakeConnection { Modes = "strict_trans_tables" };
    await DatabaseSessionInitializer.OpenAndInitializeAsync(c); Assert(c.SetCalls == 0);
});
Check("Preserve strict all tables", async () => {
    var c = new FakeConnection { Modes = "STRICT_ALL_TABLES" };
    await DatabaseSessionInitializer.OpenAndInitializeAsync(c);
    Assert(c.Modes == "STRICT_ALL_TABLES,STRICT_TRANS_TABLES");
});
Check("No substring mode match", () => {
    Assert(!DatabaseSessionInitializer.HasMode("NOT_STRICT_TRANS_TABLES", "STRICT_TRANS_TABLES"));
    return Task.CompletedTask;
});
Check("Wrong selected database", async () => {
    var c = new FakeConnection { ReportedDatabase = "not_mea" }; await Fails(c); Assert(c.SetCalls == 0);
});
Check("Missing selected database", async () => {
    var c = new FakeConnection { ReportedDatabase = null }; await Fails(c); Assert(c.SetCalls == 0);
});
Check("Open failure", async () => {
    var c = new FakeConnection { FailOpen = true }; await Fails(c, "open failure"); Assert(c.ReadCalls == 0);
});
Check("Initial read failure", async () => {
    var c = new FakeConnection { FailReadAt = 1 }; await Fails(c, "read failure"); Assert(c.SetCalls == 0);
});
Check("Set failure", async () => { await Fails(new FakeConnection { FailSet = true }, "set failure"); });
Check("Verify read failure", async () => { await Fails(new FakeConnection { FailReadAt = 2 }, "read failure"); });
Check("Ignored set rejected", async () => { await Fails(new FakeConnection { IgnoreSet = true }); });
Check("Lost mode rejected", async () => { await Fails(new FakeConnection { Modes = "NO_ENGINE_SUBSTITUTION", DropOtherModes = true }); });
Check("Database changed during initialization", async () => { await Fails(new FakeConnection { ChangeDatabaseAfterSet = true }); });
Check("Missing session modes", async () => { await Fails(new FakeConnection { NullModes = true }); });
Check("Empty session query result", async () => { await Fails(new FakeConnection { NoRows = true }); });
Check("Cleanup does not hide failure", async () => { await Fails(new FakeConnection { FailSet = true, FailDispose = true }, "set failure"); });
Check("Cancellation closes connection", async () => {
    var c = new FakeConnection();
    try { await DatabaseSessionInitializer.OpenAndInitializeAsync(c, new CancellationToken(true)); throw new Exception("Missing cancellation"); }
    catch (OperationCanceledException) { Assert(c.WasDisposed && c.ReadCalls == 0); }
});
Check("Reused physical connection initialized on every open", async () => {
    var c = new FakeConnection { ResetModesOnOpen = true };
    await DatabaseSessionInitializer.OpenAndInitializeAsync(c); c.Close();
    await DatabaseSessionInitializer.OpenAndInitializeAsync(c);
    Assert(c.OpenCalls == 2 && c.SetCalls == 2 && c.ReadCalls == 4 && c.Modes == "STRICT_TRANS_TABLES");
});

var failed = 0;
foreach (var check in checks)
{
    try { await check.Run(); }
    catch { failed++; Console.WriteLine($"FAIL: {check.Name}"); }
}
Console.WriteLine($"Connection checks: {checks.Count - failed} passed, {failed} failed, {checks.Count} total. In-memory only.");
return failed == 0 ? 0 : 1;

sealed class FakeConnection : DbConnection
{
    private ConnectionState state;
    public string? ReportedDatabase { get; set; } = DatabaseSessionInitializer.DatabaseName;
    public string Modes { get; set; } = "";
    public bool FailOpen, FailSet, IgnoreSet, DropOtherModes, ChangeDatabaseAfterSet, NullModes, NoRows, FailDispose, ResetModesOnOpen;
    public int FailReadAt, OpenCalls, ReadCalls, SetCalls;
    public bool WasDisposed;
    public List<string> Trace { get; } = [];
    [AllowNull] public override string ConnectionString { get; set; } = "";
    public override string Database => ReportedDatabase ?? "";
    public override string DataSource => "in-memory";
    public override string ServerVersion => "fake";
    public override ConnectionState State => state;
    public override void Open()
    {
        Trace.Add("open"); OpenCalls++;
        if (FailOpen) throw new InvalidOperationException("open failure");
        if (ResetModesOnOpen) Modes = "";
        state = ConnectionState.Open;
    }
    public override Task OpenAsync(CancellationToken token) { token.ThrowIfCancellationRequested(); Open(); return Task.CompletedTask; }
    public override void Close() => state = ConnectionState.Closed;
    public override void ChangeDatabase(string databaseName) => throw new NotSupportedException();
    protected override DbTransaction BeginDbTransaction(IsolationLevel isolationLevel) => throw new NotSupportedException();
    protected override DbCommand CreateDbCommand() => new FakeCommand(this);
    public override ValueTask DisposeAsync()
    {
        WasDisposed = true; Trace.Add("dispose"); Close();
        if (FailDispose) throw new InvalidOperationException("dispose failure");
        return ValueTask.CompletedTask;
    }
}

sealed class FakeCommand(FakeConnection owner) : DbCommand
{
    [AllowNull] public override string CommandText { get; set; } = "";
    public override int CommandTimeout { get; set; }
    public override CommandType CommandType { get; set; }
    public override bool DesignTimeVisible { get; set; }
    public override UpdateRowSource UpdatedRowSource { get; set; }
    protected override DbConnection? DbConnection { get; set; } = owner;
    protected override DbTransaction? DbTransaction { get; set; }
    protected override DbParameterCollection DbParameterCollection { get; } = new FakeParameters();
    public override void Cancel() => throw new NotSupportedException();
    public override void Prepare() => throw new NotSupportedException();
    protected override DbParameter CreateDbParameter() => new FakeParameter();
    public override object? ExecuteScalar() => throw new NotSupportedException();
    public override int ExecuteNonQuery()
    {
        if (CommandText != DatabaseSessionInitializer.SetSessionSql) throw new Exception("Unexpected command");
        owner.Trace.Add("set"); owner.SetCalls++;
        if (owner.FailSet) throw new InvalidOperationException("set failure");
        if (!owner.IgnoreSet) owner.Modes = owner.DropOtherModes ? "STRICT_TRANS_TABLES" : (string)Parameters["@sqlMode"].Value!;
        if (owner.ChangeDatabaseAfterSet) owner.ReportedDatabase = "not_mea";
        return 0;
    }
    protected override DbDataReader ExecuteDbDataReader(CommandBehavior behavior)
    {
        if (CommandText != DatabaseSessionInitializer.ReadSessionSql) throw new Exception("Unexpected command");
        owner.Trace.Add("read"); owner.ReadCalls++;
        if (owner.ReadCalls == owner.FailReadAt) throw new InvalidOperationException("read failure");
        var table = new DataTable(); table.Columns.Add("database", typeof(string)); table.Columns.Add("modes", typeof(string));
        if (!owner.NoRows) table.Rows.Add((object?)owner.ReportedDatabase ?? DBNull.Value, owner.NullModes ? DBNull.Value : owner.Modes);
        return table.CreateDataReader();
    }
}

sealed class FakeParameter : DbParameter
{
    public override DbType DbType { get; set; }
    public override ParameterDirection Direction { get; set; }
    public override bool IsNullable { get; set; }
    [AllowNull] public override string ParameterName { get; set; } = "";
    [AllowNull] public override string SourceColumn { get; set; } = "";
    public override object? Value { get; set; }
    public override bool SourceColumnNullMapping { get; set; }
    public override int Size { get; set; }
    public override void ResetDbType() { }
}

sealed class FakeParameters : DbParameterCollection
{
    private readonly List<DbParameter> values = [];
    public override int Count => values.Count;
    public override object SyncRoot => this;
    public override int Add(object value) { values.Add((DbParameter)value); return values.Count - 1; }
    public override void AddRange(Array items) { foreach (var item in items) Add(item); }
    public override void Clear() => values.Clear();
    public override bool Contains(object value) => values.Contains((DbParameter)value);
    public override bool Contains(string name) => IndexOf(name) >= 0;
    public override void CopyTo(Array array, int index) => ((ICollection)values).CopyTo(array, index);
    public override IEnumerator GetEnumerator() => values.GetEnumerator();
    public override int IndexOf(object value) => values.IndexOf((DbParameter)value);
    public override int IndexOf(string name) => values.FindIndex(p => p.ParameterName == name);
    public override void Insert(int index, object value) => values.Insert(index, (DbParameter)value);
    public override void Remove(object value) => values.Remove((DbParameter)value);
    public override void RemoveAt(int index) => values.RemoveAt(index);
    public override void RemoveAt(string name) => RemoveAt(IndexOf(name));
    protected override DbParameter GetParameter(int index) => values[index];
    protected override DbParameter GetParameter(string name) => values[IndexOf(name)];
    protected override void SetParameter(int index, DbParameter value) => values[index] = value;
    protected override void SetParameter(string name, DbParameter value) { var i = IndexOf(name); if (i < 0) values.Add(value); else values[i] = value; }
}
