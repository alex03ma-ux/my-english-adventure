/// <reference types="vite/client" />
import { describe, expect, test } from 'vitest';
import migration from '../../../database/migrations/003_learning_sessions.sql?raw';
import program from '../../../backend/MyEnglishAdventure.Api/Program.cs?raw';
import factory from '../../../backend/MyEnglishAdventure.Api/Models/Services/MyEnglishAdventureConnectionFactory.cs?raw';

// Static safeguards only: these checks never execute SQL or start the API.
const sql = migration.replace(/--[^\n]*/g, '');

describe('Barreras estáticas de modo SQL y conexión exclusiva', () => {
  test('Las dos autorizaciones son locales, falsas por defecto y anteriores al DDL', () => {
    expect(sql).toMatch(/DECLARE v_apply_authorized BOOLEAN DEFAULT FALSE/);
    expect(sql).toMatch(/DECLARE v_backup_verified BOOLEAN DEFAULT FALSE/);
    expect(sql).not.toContain('@mea_003_');
    expect(sql.indexOf('IF NOT v_apply_authorized OR NOT v_backup_verified')).toBeLessThan(sql.indexOf('ALTER TABLE'));
  });

  test('Habilita estrictamente la sesión conservando los otros modos antes de validar', () => {
    expect(sql).toContain("CONCAT_WS(',', NULLIF(@@SESSION.sql_mode, ''), 'STRICT_TRANS_TABLES')");
    expect(sql).not.toMatch(/SET\s+(?:@@)?GLOBAL\b/i);
    const setting = sql.indexOf('SET SESSION sql_mode = CONCAT_WS');
    const guard = sql.indexOf('@@sql_mode NOT REGEXP');
    expect(setting).toBeGreaterThan(sql.indexOf("DATABASE() <> 'my_english_adventure'"));
    expect(setting).toBeLessThan(guard);
    expect(guard).toBeLessThan(sql.indexOf('ALTER TABLE'));
  });

  test('Conserva la restauración explícita al salir normalmente y ante excepciones', () => {
    expect(sql).toContain('DECLARE v_original_sql_mode TEXT DEFAULT @@SESSION.sql_mode');
    expect(sql).toMatch(/DECLARE EXIT HANDLER FOR SQLEXCEPTION[\s\S]*?SET SESSION sql_mode = v_original_sql_mode;[\s\S]*?RESIGNAL;/);
    expect(sql.match(/SET SESSION sql_mode = v_original_sql_mode;/g)).toHaveLength(2);
    expect(sql.trim()).toMatch(/SET SESSION sql_mode = v_original_sql_mode;\s*SET v_mode_touched = FALSE;\s*END\$\$\s*DELIMITER ;$/);
  });

  test('No elimina los bloqueos de motor, tipos, claves, versión y objetos previos', () => {
    for (const check of ['@@foreign_key_checks <> 1', '@@check_constraint_checks <> 1', '@@innodb_page_size < 16384',
      "ENGINE = 'InnoDB'", "DATA_TYPE = 'bigint'", "NON_UNIQUE = 0", "VERSION() NOT LIKE '%MariaDB%'",
      'objetos existentes o aplicacion parcial; NO reejecutar']) expect(sql).toContain(check);
  });

  test('Las cinco aperturas usan la factoría y mantienen la transacción de registro', () => {
    expect(program.match(/await connectionFactory.OpenAsync\(\)/g)).toHaveLength(5);
    expect(program).not.toContain('new MySqlConnector.MySqlConnection');
    expect(program).not.toContain('await connection.OpenAsync()');
    expect(program).toContain('AddScoped<MyEnglishAdventure.Api.Services.MyEnglishAdventureConnectionFactory>()');
    expect(program).toContain('await connection.BeginTransactionAsync()');
    expect(program).toContain('await transaction.CommitAsync()');
    expect(program).toContain('await transaction.RollbackAsync()');
  });

  test('La factoría rechaza una base incorrecta antes de abrir y exige inicialización', () => {
    const databaseCheck = factory.indexOf('string.Equals(options.Database, DatabaseSessionInitializer.DatabaseName');
    expect(databaseCheck).toBeGreaterThan(-1);
    expect(databaseCheck).toBeLessThan(factory.indexOf('new MySqlConnection('));
    expect(factory).toContain('options.ConnectionReset = true;');
    expect(factory.indexOf('await DatabaseSessionInitializer.OpenAndInitializeAsync')).toBeLessThan(factory.indexOf('return connection;'));
  });
});
