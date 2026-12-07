-- MIGRACION INCREMENTAL PREPARADA. NO EJECUTADA NI VALIDADA EN MARIADB.
-- Revisar 003_learning_sessions.test.preflight.sql y docs/ENSAYO_MIGRACION_003_TEST.md.
-- No ejecutar 001 y 002 antes de este archivo: ambos son esquemas históricos completos.
-- MariaDB >= 10.4, InnoDB, páginas >=16 KiB, claves externas y CHECK activos.
-- Seleccionar my_english_adventure_test. El cliente debe soportar DELIMITER.
-- Solo después de autorizaciones, respaldo y restauración de ensayo, el operador
-- cambiará A TRUE las DOS confirmaciones LOCALES dentro de ESTE bloque.
-- No se leen variables @ de ejecuciones anteriores de phpMyAdmin.
-- El bloque no es una transacción DDL. Un fallo posterior puede dejar cambios parciales.
DELIMITER $$
BEGIN NOT ATOMIC
  DECLARE v_apply_authorized BOOLEAN DEFAULT FALSE;
  DECLARE v_backup_verified BOOLEAN DEFAULT FALSE;
  DECLARE v_original_sql_mode TEXT DEFAULT @@SESSION.sql_mode;
  DECLARE v_mode_touched BOOLEAN DEFAULT FALSE;
  -- Observabilidad exclusiva del ensayo; no altera las reglas ni el DDL original.
  DECLARE v_test_connection_id BIGINT UNSIGNED DEFAULT CONNECTION_ID();
  DECLARE v_test_global_mode TEXT DEFAULT @@GLOBAL.sql_mode;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    IF v_mode_touched THEN
      SET SESSION sql_mode = v_original_sql_mode;
    END IF;
    SELECT 'migration-error' AS test_stage,
      CONNECTION_ID() AS connection_id,
      CONNECTION_ID() = v_test_connection_id AS same_connection,
      @@SESSION.sql_mode = v_original_sql_mode AS original_mode_restored,
      @@GLOBAL.sql_mode = v_test_global_mode AS global_mode_unchanged;
    RESIGNAL;
  END;

  IF NOT v_apply_authorized OR NOT v_backup_verified THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003 bloqueada: faltan autorizacion y respaldo verificado';
  END IF;
  IF DATABASE() IS NULL OR DATABASE() <> 'my_english_adventure_test' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: seleccionar exclusivamente my_english_adventure_test';
  END IF;
  IF VERSION() NOT LIKE '%MariaDB%' OR
     (CAST(SUBSTRING_INDEX(VERSION(), '.', 1) AS UNSIGNED) * 100 +
      CAST(SUBSTRING_INDEX(SUBSTRING_INDEX(VERSION(), '.', 2), '.', -1) AS UNSIGNED)) < 1004 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: requiere MariaDB 10.4 o posterior y ensayo de compatibilidad';
  END IF;
  -- La inicialización y todo el DDL pertenecen a una sola instrucción/conexión.
  -- Se conservan todos los modos anteriores; no se cambia ningún valor GLOBAL.
  SET v_mode_touched = TRUE;
  IF FIND_IN_SET('STRICT_TRANS_TABLES', UPPER(@@SESSION.sql_mode)) = 0 THEN
    SET SESSION sql_mode = CONCAT_WS(',', NULLIF(@@SESSION.sql_mode, ''), 'STRICT_TRANS_TABLES');
  END IF;
  SELECT 'migration-strict-active' AS test_stage,
    CONNECTION_ID() AS connection_id,
    CONNECTION_ID() = v_test_connection_id AS same_connection,
    FIND_IN_SET('STRICT_TRANS_TABLES', UPPER(@@SESSION.sql_mode)) > 0 AS strict_active,
    @@GLOBAL.sql_mode = v_test_global_mode AS global_mode_unchanged;
  IF @@foreign_key_checks <> 1 OR @@check_constraint_checks <> 1 OR @@innodb_page_size < 16384 OR
     @@sql_mode NOT REGEXP '(^|,)(STRICT_TRANS_TABLES|STRICT_ALL_TABLES)(,|$)' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: revisar FK, CHECK, modo estricto y tamano de pagina';
  END IF;
  IF (SELECT COUNT(*) FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = 'my_english_adventure_test' AND TABLE_TYPE = 'BASE TABLE' AND ENGINE = 'InnoDB'
       AND TABLE_NAME IN ('students','daily_learning_assignments','daily_assignment_verbs',
        'student_learning_progress','student_verb_mastery','verbs','verb_examples','verb_review_sessions')) <> 8 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: faltan tablas base o motores InnoDB';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.PARTITIONS WHERE TABLE_SCHEMA = 'my_english_adventure_test'
       AND TABLE_NAME IN ('students','daily_learning_assignments','student_verb_mastery','verbs','verb_review_sessions')
       AND PARTITION_NAME IS NOT NULL) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: tablas padre particionadas incompatibles';
  END IF;
  -- Tipos esperados del esquema permitido; no se convierten tipos automáticamente.
  IF (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = 'my_english_adventure_test'
       AND DATA_TYPE = 'bigint' AND COLUMN_TYPE LIKE '%unsigned%' AND IS_NULLABLE = 'NO'
       AND ((TABLE_NAME = 'students' AND COLUMN_NAME = 'id')
        OR (TABLE_NAME = 'daily_learning_assignments' AND COLUMN_NAME IN ('id','student_id'))
        OR (TABLE_NAME = 'daily_assignment_verbs' AND COLUMN_NAME IN ('id','assignment_id','verb_id'))
        OR (TABLE_NAME = 'student_learning_progress' AND COLUMN_NAME IN ('id','student_id'))
        OR (TABLE_NAME = 'student_verb_mastery' AND COLUMN_NAME IN ('id','student_id','verb_id'))
        OR (TABLE_NAME = 'verbs' AND COLUMN_NAME = 'id')
        OR (TABLE_NAME = 'verb_examples' AND COLUMN_NAME IN ('id','verb_id'))
        OR (TABLE_NAME = 'verb_review_sessions' AND COLUMN_NAME IN ('id','student_verb_mastery_id')))) <> 16 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: IDs existentes no son BIGINT UNSIGNED NOT NULL esperados';
  END IF;
  IF (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = 'my_english_adventure_test'
       AND TABLE_NAME IN ('students','daily_learning_assignments','daily_assignment_verbs','student_learning_progress',
        'student_verb_mastery','verbs','verb_examples','verb_review_sessions')
       AND INDEX_NAME = 'PRIMARY' AND COLUMN_NAME = 'id' AND SEQ_IN_INDEX = 1) <> 8 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: revisar claves primarias existentes';
  END IF;
  IF (SELECT COUNT(DISTINCT CONCAT(TABLE_NAME, ':', cols)) FROM (
       SELECT TABLE_NAME, INDEX_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX SEPARATOR ',') AS cols
       FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = 'my_english_adventure_test' AND NON_UNIQUE = 0
       GROUP BY TABLE_NAME, INDEX_NAME
     ) existing_unique WHERE CONCAT(TABLE_NAME, ':', cols) IN (
       'daily_learning_assignments:student_id,day_number',
       'daily_assignment_verbs:assignment_id,verb_id','daily_assignment_verbs:assignment_id,position_number',
       'student_learning_progress:student_id','student_verb_mastery:student_id,verb_id',
       'verb_review_sessions:student_verb_mastery_id,mastery_counted_date')) < 6 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: faltan unicidades esperadas; revisar preflight';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = 'my_english_adventure_test'
       AND TABLE_NAME = 'verb_review_sessions' AND COLUMN_NAME = 'session_type'
       AND COLUMN_TYPE = 'enum(''scheduled'',''voluntary'')' AND IS_NULLABLE = 'NO'
       AND CHARACTER_SET_NAME = 'utf8mb4' AND COLLATION_NAME = 'utf8mb4_unicode_ci') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: session_type existente no coincide con el contrato';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'my_english_adventure_test'
       AND TABLE_NAME IN ('learning_sessions','learning_session_questions','learning_session_events')) OR
     EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = 'my_english_adventure_test'
       AND TABLE_NAME = 'verb_review_sessions' AND COLUMN_NAME IN ('learning_session_id','learning_student_id')) OR
     EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = 'my_english_adventure_test'
       AND INDEX_NAME IN ('uq_mea_assignment_owner','uq_mea_mastery_owner','uq_mea_review_session_verb')) OR
     EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = 'my_english_adventure_test'
       AND (CONSTRAINT_NAME LIKE 'fk_mea_%' OR CONSTRAINT_NAME LIKE 'ck_mea_%')) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '003: objetos existentes o aplicacion parcial; NO reejecutar';
  END IF;

  -- Paso 1: índices compuestos para imponer pertenencia al mismo estudiante.
  ALTER TABLE my_english_adventure_test.daily_learning_assignments
    ADD UNIQUE KEY uq_mea_assignment_owner (id, student_id);
  ALTER TABLE my_english_adventure_test.student_verb_mastery
    ADD UNIQUE KEY uq_mea_mastery_owner (id, student_id);

  -- Paso 2: cabecera histórica de cada intento o práctica; no duplica progreso.
  CREATE TABLE my_english_adventure_test.learning_sessions (
    id VARCHAR(200) NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,
    kind ENUM('assessment','voluntary-review','scheduled-review') NOT NULL,
    review_session_type ENUM('scheduled','voluntary') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
    contract_version SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    course_id VARCHAR(200) NOT NULL,
    level_code VARCHAR(200) NOT NULL,
    assignment_id BIGINT UNSIGNED NULL,
    attempt_number BIGINT UNSIGNED NULL,
    lesson_id VARCHAR(200) NULL,
    lesson_version VARCHAR(200) NULL,
    day_number BIGINT UNSIGNED NULL,
    bank_id VARCHAR(200) NULL,
    bank_version VARCHAR(200) NULL,
    approval_policy_version VARCHAR(200) NULL,
    independent_required INT UNSIGNED NULL,
    question_count INT UNSIGNED NOT NULL,
    status ENUM('in-progress','completed') NOT NULL DEFAULT 'in-progress',
    revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
    current_question_index INT UNSIGNED NOT NULL DEFAULT 0,
    definition_json LONGTEXT NOT NULL,
    definition_sha256 BINARY(32) NOT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,
    completed_at DATETIME(3) NULL,
    active_assignment_id BIGINT UNSIGNED GENERATED ALWAYS AS
      (CASE WHEN kind = 'assessment' AND status = 'in-progress' THEN assignment_id ELSE NULL END) PERSISTENT,
    PRIMARY KEY (id),
    UNIQUE KEY uq_mea_assessment_attempt (assignment_id, attempt_number),
    UNIQUE KEY uq_mea_active_assignment (active_assignment_id),
    UNIQUE KEY uq_mea_session_review_owner (id, student_id, review_session_type),
    KEY idx_mea_session_assignment_owner (assignment_id, student_id),
    KEY idx_mea_session_resume (student_id, kind, status, updated_at),
    KEY idx_mea_session_history (student_id, created_at, id),
    CONSTRAINT fk_mea_session_student FOREIGN KEY (student_id)
      REFERENCES my_english_adventure_test.students (id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_mea_session_assignment_owner FOREIGN KEY (assignment_id, student_id)
      REFERENCES my_english_adventure_test.daily_learning_assignments (id, student_id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT ck_mea_session_numbers CHECK (contract_version = 1 AND question_count > 0
      AND current_question_index < question_count AND revision <= 9007199254740991),
    CONSTRAINT ck_mea_session_kind CHECK (
      (kind = 'assessment' AND review_session_type IS NULL AND assignment_id IS NOT NULL
       AND attempt_number IS NOT NULL AND attempt_number BETWEEN 1 AND 9007199254740991
       AND lesson_id IS NOT NULL AND lesson_version IS NOT NULL AND day_number IS NOT NULL AND day_number BETWEEN 1 AND 9007199254740991
       AND bank_id IS NOT NULL AND bank_version IS NOT NULL AND approval_policy_version IS NOT NULL
       AND independent_required IS NOT NULL AND independent_required BETWEEN 1 AND question_count)
      OR (kind IN ('voluntary-review','scheduled-review') AND assignment_id IS NULL AND attempt_number IS NULL
       AND lesson_id IS NULL AND lesson_version IS NULL AND day_number IS NULL AND bank_id IS NULL AND bank_version IS NULL
       AND approval_policy_version IS NULL AND independent_required IS NULL AND review_session_type IS NOT NULL
       AND ((kind = 'voluntary-review' AND review_session_type = 'voluntary')
         OR (kind = 'scheduled-review' AND review_session_type = 'scheduled')))),
    CONSTRAINT ck_mea_day_one_policy CHECK (approval_policy_version IS NULL
      OR approval_policy_version <> 'day-one-independent-v1' OR (question_count = 15 AND independent_required = 12)),
    CONSTRAINT ck_mea_session_completion CHECK (
      (status = 'in-progress' AND completed_at IS NULL) OR
      (status = 'completed' AND completed_at IS NOT NULL AND current_question_index = question_count - 1)),
    CONSTRAINT ck_mea_session_json CHECK (JSON_VALID(definition_json)
      AND JSON_TYPE(definition_json) = 'OBJECT'),
    CONSTRAINT ck_mea_session_hash CHECK (definition_sha256 = UNHEX(SHA2(definition_json, 256)))
  ) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

  -- Paso 3: copia histórica por pregunta y proyección reconstruible del estado.
  CREATE TABLE my_english_adventure_test.learning_session_questions (
    session_id VARCHAR(200) NOT NULL,
    question_id VARCHAR(200) NOT NULL,
    position_number INT UNSIGNED NOT NULL,
    verb_id BIGINT UNSIGNED NOT NULL,
    tense VARCHAR(200) NOT NULL,
    exercise_type VARCHAR(50) NOT NULL,
    source_exercise_id VARCHAR(200) NOT NULL,
    source_verb_key VARCHAR(200) NOT NULL,
    lesson_id VARCHAR(200) NOT NULL,
    lesson_version VARCHAR(200) NOT NULL,
    day_number BIGINT UNSIGNED NOT NULL,
    bank_id VARCHAR(200) NOT NULL,
    bank_version VARCHAR(200) NOT NULL,
    content_version VARCHAR(200) NOT NULL,
    evaluator_version VARCHAR(200) NOT NULL,
    snapshot_json LONGTEXT NOT NULL,
    snapshot_sha256 BINARY(32) NOT NULL,
    resolution ENUM('pending','independent','supported','revealed') NOT NULL DEFAULT 'pending',
    attempts BIGINT UNSIGNED NOT NULL DEFAULT 0,
    errors BIGINT UNSIGNED NOT NULL DEFAULT 0,
    hints_used TINYINT UNSIGNED NOT NULL DEFAULT 0,
    transcript_used TINYINT UNSIGNED NOT NULL DEFAULT 0,
    state_revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (session_id, question_id),
    UNIQUE KEY uq_mea_question_position (session_id, position_number),
    KEY idx_mea_question_difficulty (verb_id, tense, resolution, session_id),
    CONSTRAINT fk_mea_question_session FOREIGN KEY (session_id)
      REFERENCES my_english_adventure_test.learning_sessions (id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_mea_question_verb FOREIGN KEY (verb_id)
      REFERENCES my_english_adventure_test.verbs (id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT ck_mea_question_snapshot CHECK (JSON_VALID(snapshot_json) AND JSON_TYPE(snapshot_json) = 'OBJECT'
      AND JSON_CONTAINS_PATH(snapshot_json, 'all', '$.id', '$.position', '$.exercise', '$.hints',
        '$.englishSentence', '$.spanishSentence', '$.bank', '$.lesson', '$.contentVersion', '$.evaluatorVersion', '$.tense') = 1
      AND JSON_LENGTH(JSON_EXTRACT(snapshot_json, '$.hints')) = 3),
    CONSTRAINT ck_mea_question_hash CHECK (snapshot_sha256 = UNHEX(SHA2(snapshot_json, 256))),
    CONSTRAINT ck_mea_question_identity CHECK (
      JSON_TYPE(JSON_EXTRACT(snapshot_json, '$.id')) = 'STRING'
      AND JSON_TYPE(JSON_EXTRACT(snapshot_json, '$.position')) = 'INTEGER'
      AND JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.id')) = question_id
      AND JSON_EXTRACT(snapshot_json, '$.position') = position_number),
    CONSTRAINT ck_mea_question_bounds CHECK (day_number BETWEEN 1 AND 9007199254740991
      AND attempts <= 9007199254740991 AND errors <= attempts AND hints_used <= 3
      AND transcript_used IN (0,1) AND state_revision <= 9007199254740991),
    CONSTRAINT ck_mea_question_resolution CHECK (
      (resolution IN ('pending','revealed') AND errors = attempts) OR
      (resolution IN ('independent','supported') AND attempts > 0 AND errors = attempts - 1)),
    CONSTRAINT ck_mea_question_support CHECK (
      (resolution <> 'independent' OR (hints_used = 0 AND transcript_used = 0))
      AND (resolution <> 'supported' OR hints_used > 0 OR transcript_used = 1)
      AND (resolution <> 'revealed' OR hints_used = 3)
      AND (transcript_used = 0 OR exercise_type = 'listening'))
  ) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

  -- Paso 4: historial append-only. El backend valida comandos, no acepta totales del cliente.
  CREATE TABLE my_english_adventure_test.learning_session_events (
    session_id VARCHAR(200) NOT NULL,
    event_id VARCHAR(200) NOT NULL,
    event_sequence BIGINT UNSIGNED NOT NULL,
    question_id VARCHAR(200) NULL,
    event_type ENUM('answer-submitted','hint-requested','transcript-requested',
      'solution-revealed','question-advanced','session-completed') NOT NULL,
    answer_outcome ENUM('answer-correct','answer-error') NULL,
    command_json LONGTEXT NOT NULL,
    command_sha256 BINARY(32) NOT NULL,
    occurred_at DATETIME(3) NOT NULL,
    received_at DATETIME(3) NOT NULL,
    PRIMARY KEY (session_id, event_id),
    UNIQUE KEY uq_mea_event_sequence (session_id, event_sequence),
    KEY idx_mea_event_question (session_id, question_id, event_sequence),
    CONSTRAINT fk_mea_event_session FOREIGN KEY (session_id)
      REFERENCES my_english_adventure_test.learning_sessions (id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_mea_event_question FOREIGN KEY (session_id, question_id)
      REFERENCES my_english_adventure_test.learning_session_questions (session_id, question_id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT ck_mea_event_sequence CHECK (event_sequence BETWEEN 1 AND 9007199254740991),
    CONSTRAINT ck_mea_event_shape CHECK (
      (event_type = 'session-completed' AND question_id IS NULL) OR
      (event_type <> 'session-completed' AND question_id IS NOT NULL)),
    CONSTRAINT ck_mea_event_answer CHECK (
      (event_type = 'answer-submitted' AND answer_outcome IS NOT NULL) OR
      (event_type <> 'answer-submitted' AND answer_outcome IS NULL)),
    CONSTRAINT ck_mea_event_json CHECK (JSON_VALID(command_json) AND JSON_TYPE(command_json) = 'OBJECT'
      AND JSON_CONTAINS_PATH(command_json, 'all', '$.id', '$.sessionId', '$.sequence', '$.occurredAt', '$.payload') = 1),
    CONSTRAINT ck_mea_event_hash CHECK (command_sha256 = UNHEX(SHA2(command_json, 256))),
    CONSTRAINT ck_mea_event_identity CHECK (
      JSON_TYPE(JSON_EXTRACT(command_json, '$.id')) = 'STRING'
      AND JSON_TYPE(JSON_EXTRACT(command_json, '$.sessionId')) = 'STRING'
      AND JSON_TYPE(JSON_EXTRACT(command_json, '$.sequence')) = 'INTEGER'
      AND JSON_TYPE(JSON_EXTRACT(command_json, '$.payload')) = 'OBJECT'
      AND JSON_CONTAINS_PATH(command_json, 'one', '$.payload.type') = 1
      AND JSON_UNQUOTE(JSON_EXTRACT(command_json, '$.id')) = event_id
      AND JSON_UNQUOTE(JSON_EXTRACT(command_json, '$.sessionId')) = session_id
      AND JSON_EXTRACT(command_json, '$.sequence') = event_sequence
      AND JSON_UNQUOTE(JSON_EXTRACT(command_json, '$.payload.type')) = event_type)
  ) ENGINE=InnoDB ROW_FORMAT=DYNAMIC DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

  -- Paso 5: vínculo nullable para no reescribir ni inventar historial anterior.
  -- Los dos FK compuestos imponen mismo estudiante y tipo de repaso, nunca assessment.
  ALTER TABLE my_english_adventure_test.verb_review_sessions
    ADD COLUMN learning_session_id VARCHAR(200) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NULL,
    ADD COLUMN learning_student_id BIGINT UNSIGNED NULL,
    ADD UNIQUE KEY uq_mea_review_session_verb (learning_session_id, student_verb_mastery_id),
    ADD KEY idx_mea_review_learning_owner (learning_session_id, learning_student_id, session_type),
    ADD KEY idx_mea_review_mastery_owner (student_verb_mastery_id, learning_student_id),
    ADD CONSTRAINT fk_mea_review_learning_owner FOREIGN KEY (learning_session_id, learning_student_id, session_type)
      REFERENCES my_english_adventure_test.learning_sessions (id, student_id, review_session_type) ON UPDATE RESTRICT ON DELETE RESTRICT,
    ADD CONSTRAINT fk_mea_review_mastery_owner FOREIGN KEY (student_verb_mastery_id, learning_student_id)
      REFERENCES my_english_adventure_test.student_verb_mastery (id, student_id) ON UPDATE RESTRICT ON DELETE RESTRICT,
    ADD CONSTRAINT ck_mea_review_link CHECK (
      (learning_session_id IS NULL AND learning_student_id IS NULL) OR
      (learning_session_id IS NOT NULL AND learning_student_id IS NOT NULL)),
    ADD CONSTRAINT ck_mea_review_voluntary CHECK (
      learning_session_id IS NULL OR session_type <> 'voluntary' OR counts_for_mastery = 0);

  SET SESSION sql_mode = v_original_sql_mode;
  SET v_mode_touched = FALSE;
  SELECT 'migration-completed' AS test_stage,
    CONNECTION_ID() AS connection_id,
    CONNECTION_ID() = v_test_connection_id AS same_connection,
    @@SESSION.sql_mode = v_original_sql_mode AS original_mode_restored,
    @@GLOBAL.sql_mode = v_test_global_mode AS global_mode_unchanged;
END$$
DELIMITER ;
