using MySqlConnector;

namespace MyEnglishAdventure.Api.Services;

public sealed class MyEnglishAdventureConnectionFactory(IConfiguration configuration)
{
    public async Task<MySqlConnection> OpenAsync(CancellationToken cancellationToken = default)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("No se encontró la configuración de conexión.");

        var options = new MySqlConnectionStringBuilder(connectionString);
        // Reject a wrong/missing configured database BEFORE opening any connection.
        if (!string.Equals(options.Database, DatabaseSessionInitializer.DatabaseName, StringComparison.Ordinal))
            throw new InvalidOperationException("La configuración debe seleccionar la base de My English Adventure.");
        // Prevent inherited session state when the physical connection is pooled.
        options.ConnectionReset = true;
        var connection = new MySqlConnection(options.ConnectionString);
        await DatabaseSessionInitializer.OpenAndInitializeAsync(connection, cancellationToken);
        return connection;
    }
}
