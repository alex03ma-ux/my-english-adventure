using System.Data.Common;

namespace MyEnglishAdventure.Api.Services;

// No credentials or server-global state. Tests use an in-memory DbConnection fake.
public static class DatabaseSessionInitializer
{
    public const string DatabaseName = "my_english_adventure";
    public const string ReadSessionSql = "SELECT DATABASE(), @@SESSION.sql_mode;";
    public const string SetSessionSql = "SET SESSION sql_mode = @sqlMode;";

    public static bool HasMode(string modes, string mode) => modes.Split(',', StringSplitOptions.RemoveEmptyEntries)
        .Any(value => string.Equals(value.Trim(), mode, StringComparison.OrdinalIgnoreCase));

    public static string AddStrictMode(string modes) => HasMode(modes, "STRICT_TRANS_TABLES")
        ? modes : string.IsNullOrEmpty(modes) ? "STRICT_TRANS_TABLES" : modes + ",STRICT_TRANS_TABLES";

    public static async Task OpenAndInitializeAsync(DbConnection connection, CancellationToken cancellationToken = default)
    {
        try
        {
            // Executed after EVERY open, including a connection retrieved from a pool.
            await connection.OpenAsync(cancellationToken);
            var original = await ReadAsync(connection, cancellationToken);
            EnsureDatabase(original.Database);
            if (!HasMode(original.Modes, "STRICT_TRANS_TABLES"))
            {
                await using var command = connection.CreateCommand();
                command.CommandText = SetSessionSql;
                var parameter = command.CreateParameter();
                parameter.ParameterName = "@sqlMode";
                parameter.Value = AddStrictMode(original.Modes);
                command.Parameters.Add(parameter);
                await command.ExecuteNonQueryAsync(cancellationToken);
            }

            var verified = await ReadAsync(connection, cancellationToken);
            EnsureDatabase(verified.Database);
            if (!HasMode(verified.Modes, "STRICT_TRANS_TABLES") ||
                original.Modes.Split(',', StringSplitOptions.RemoveEmptyEntries).Any(mode => !HasMode(verified.Modes, mode.Trim())))
                throw new InvalidOperationException("No se pudo verificar el modo SQL de la conexión de My English Adventure.");
        }
        catch
        {
            // Never return an uninitialized connection. Cleanup must not hide the cause.
            try { await connection.DisposeAsync(); } catch { }
            throw;
        }
    }

    private static void EnsureDatabase(string? database)
    {
        if (!string.Equals(database, DatabaseName, StringComparison.Ordinal))
            throw new InvalidOperationException("La conexión no seleccionó la base de My English Adventure.");
    }

    private static async Task<(string? Database, string Modes)> ReadAsync(DbConnection connection, CancellationToken cancellationToken)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = ReadSessionSql;
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken) || reader.IsDBNull(1))
            throw new InvalidOperationException("No se pudo consultar el estado SQL de la conexión.");
        return (reader.IsDBNull(0) ? null : reader.GetString(0), reader.GetString(1));
    }
}
