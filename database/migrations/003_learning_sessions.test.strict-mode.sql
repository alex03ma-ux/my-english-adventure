-- DIAGNOSTICO PREPARADO, NO EJECUTADO. No DDL, no DML, no permisos ni SET GLOBAL.
-- phpMyAdmin 5.2.1: importar el bloque COMPLETO con la base de pruebas seleccionada.
-- Solo tras autorización específica cambiar v_diagnostic_authorized a TRUE en la copia a ejecutar.
-- Ambos escenarios ocurren dentro de la misma instrucción y conexión.
DELIMITER $$
BEGIN NOT ATOMIC
  DECLARE v_diagnostic_authorized BOOLEAN DEFAULT FALSE;
  DECLARE v_original_sql_mode TEXT DEFAULT @@SESSION.sql_mode;
  DECLARE v_global_sql_mode TEXT DEFAULT @@GLOBAL.sql_mode;
  DECLARE v_connection_id BIGINT UNSIGNED DEFAULT CONNECTION_ID();
  DECLARE v_mode_touched BOOLEAN DEFAULT FALSE;
  DECLARE v_expected_exception_seen BOOLEAN DEFAULT FALSE;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    IF v_mode_touched THEN
      SET SESSION sql_mode = v_original_sql_mode;
    END IF;
    SELECT 'unexpected-error-or-blocked' AS test_stage,
      CONNECTION_ID() AS connection_id,
      CONNECTION_ID() = v_connection_id AS same_connection,
      @@SESSION.sql_mode = v_original_sql_mode AS original_mode_restored,
      @@GLOBAL.sql_mode = v_global_sql_mode AS global_mode_unchanged;
    RESIGNAL;
  END;

  IF NOT v_diagnostic_authorized THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Diagnostico bloqueado: falta autorizacion local';
  END IF;
  IF DATABASE() IS NULL OR DATABASE() <> 'my_english_adventure_test' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Diagnostico exclusivo de my_english_adventure_test';
  END IF;
  IF VERSION() NOT LIKE '%MariaDB%' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Diagnostico preparado para MariaDB';
  END IF;

  -- Escenario 1: activación verificada y restauración normal.
  SET v_mode_touched = TRUE;
  IF FIND_IN_SET('STRICT_TRANS_TABLES', UPPER(@@SESSION.sql_mode)) = 0 THEN
    SET SESSION sql_mode = CONCAT_WS(',', NULLIF(@@SESSION.sql_mode, ''), 'STRICT_TRANS_TABLES');
  END IF;
  IF FIND_IN_SET('STRICT_TRANS_TABLES', UPPER(@@SESSION.sql_mode)) = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No se activo STRICT_TRANS_TABLES';
  END IF;
  SELECT 'success-strict-active' AS test_stage, CONNECTION_ID() AS connection_id,
    CONNECTION_ID() = v_connection_id AS same_connection,
    @@SESSION.sql_mode AS session_sql_mode, 1 AS strict_active,
    @@GLOBAL.sql_mode = v_global_sql_mode AS global_mode_unchanged;
  SET SESSION sql_mode = v_original_sql_mode;
  SET v_mode_touched = FALSE;
  IF @@SESSION.sql_mode <> v_original_sql_mode THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No se restauro el modo original';
  END IF;
  SELECT 'success-restored' AS test_stage, CONNECTION_ID() AS connection_id,
    CONNECTION_ID() = v_connection_id AS same_connection,
    @@SESSION.sql_mode = v_original_sql_mode AS original_mode_restored,
    @@GLOBAL.sql_mode = v_global_sql_mode AS global_mode_unchanged;

  -- Escenario 2: el manejador restaura y RESIGNAL propaga la excepción esperada.
  -- Solo el SQLSTATE 45001 deliberado se captura por el observador externo.
  BEGIN
    DECLARE CONTINUE HANDLER FOR SQLSTATE '45001' SET v_expected_exception_seen = TRUE;
    BEGIN
      DECLARE EXIT HANDLER FOR SQLEXCEPTION
      BEGIN
        SET SESSION sql_mode = v_original_sql_mode;
        SET v_mode_touched = FALSE;
        SELECT 'exception-restored' AS test_stage, CONNECTION_ID() AS connection_id,
          CONNECTION_ID() = v_connection_id AS same_connection,
          @@SESSION.sql_mode = v_original_sql_mode AS original_mode_restored,
          @@GLOBAL.sql_mode = v_global_sql_mode AS global_mode_unchanged;
        RESIGNAL;
      END;
      SET v_mode_touched = TRUE;
      IF FIND_IN_SET('STRICT_TRANS_TABLES', UPPER(@@SESSION.sql_mode)) = 0 THEN
        SET SESSION sql_mode = CONCAT_WS(',', NULLIF(@@SESSION.sql_mode, ''), 'STRICT_TRANS_TABLES');
      END IF;
      IF FIND_IN_SET('STRICT_TRANS_TABLES', UPPER(@@SESSION.sql_mode)) = 0 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'No se activo modo estricto en escenario de error';
      END IF;
      SELECT 'exception-strict-active' AS test_stage, CONNECTION_ID() AS connection_id,
        CONNECTION_ID() = v_connection_id AS same_connection,
        @@SESSION.sql_mode AS session_sql_mode, 1 AS strict_active,
        @@GLOBAL.sql_mode = v_global_sql_mode AS global_mode_unchanged;
      SIGNAL SQLSTATE '45001' SET MESSAGE_TEXT = 'Excepcion controlada sin DDL';
    END;
  END;
  IF NOT v_expected_exception_seen OR @@SESSION.sql_mode <> v_original_sql_mode
      OR CONNECTION_ID() <> v_connection_id OR @@GLOBAL.sql_mode <> v_global_sql_mode THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Diagnostico incompleto o estado no restaurado';
  END IF;
  SELECT 'diagnostic-completed' AS test_stage, CONNECTION_ID() AS connection_id,
    1 AS same_connection, 1 AS original_mode_restored,
    1 AS expected_exception_observed, 1 AS global_mode_unchanged;
END$$
DELIMITER ;
