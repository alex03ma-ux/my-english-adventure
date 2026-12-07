-- PREPARADO, NO EJECUTADO. Solo metadatos de my_english_adventure_test.
-- Seleccionar esa base en el cliente. No devuelve registros de estudiantes.
SELECT DATABASE() AS selected_database, VERSION() AS server_version,
       @@sql_mode AS sql_mode, @@foreign_key_checks AS foreign_key_checks,
       @@check_constraint_checks AS check_constraint_checks,
       @@innodb_page_size AS innodb_page_size;

SELECT TABLE_NAME, TABLE_TYPE, ENGINE, ROW_FORMAT, TABLE_COLLATION
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'my_english_adventure_test'
ORDER BY TABLE_NAME;

SELECT TABLE_NAME, ORDINAL_POSITION, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE,
       COLUMN_DEFAULT, EXTRA, CHARACTER_SET_NAME, COLLATION_NAME, GENERATION_EXPRESSION
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'my_english_adventure_test'
  AND TABLE_NAME IN ('students','daily_learning_assignments','daily_assignment_verbs',
    'student_learning_progress','student_verb_mastery','verbs','verb_examples','verb_review_sessions')
ORDER BY TABLE_NAME, ORDINAL_POSITION;

SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME, SUB_PART, INDEX_TYPE
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = 'my_english_adventure_test'
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

SELECT k.TABLE_NAME, k.CONSTRAINT_NAME, k.ORDINAL_POSITION, k.COLUMN_NAME,
       k.REFERENCED_TABLE_SCHEMA, k.REFERENCED_TABLE_NAME, k.REFERENCED_COLUMN_NAME,
       r.UPDATE_RULE, r.DELETE_RULE
FROM information_schema.KEY_COLUMN_USAGE k
JOIN information_schema.REFERENTIAL_CONSTRAINTS r
  ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
 AND r.TABLE_NAME = k.TABLE_NAME AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
WHERE k.TABLE_SCHEMA = 'my_english_adventure_test'
ORDER BY k.TABLE_NAME, k.CONSTRAINT_NAME, k.ORDINAL_POSITION;

SELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE
FROM information_schema.TABLE_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = 'my_english_adventure_test'
ORDER BY TABLE_NAME, CONSTRAINT_NAME;

SELECT TABLE_NAME, CONSTRAINT_NAME, CHECK_CLAUSE
FROM information_schema.CHECK_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = 'my_english_adventure_test'
ORDER BY TABLE_NAME, CONSTRAINT_NAME;

SELECT TABLE_NAME, PARTITION_NAME, PARTITION_METHOD
FROM information_schema.PARTITIONS
WHERE TABLE_SCHEMA = 'my_english_adventure_test' AND PARTITION_NAME IS NOT NULL;

-- Solo nombres de objetos: revisar dependencias antes de cualquier ALTER.
SELECT TRIGGER_NAME, EVENT_OBJECT_TABLE, EVENT_MANIPULATION, ACTION_TIMING
FROM information_schema.TRIGGERS
WHERE TRIGGER_SCHEMA = 'my_english_adventure_test';

SHOW CREATE TABLE my_english_adventure_test.students;
SHOW CREATE TABLE my_english_adventure_test.daily_learning_assignments;
SHOW CREATE TABLE my_english_adventure_test.daily_assignment_verbs;
SHOW CREATE TABLE my_english_adventure_test.student_learning_progress;
SHOW CREATE TABLE my_english_adventure_test.student_verb_mastery;
SHOW CREATE TABLE my_english_adventure_test.verbs;
SHOW CREATE TABLE my_english_adventure_test.verb_examples;
SHOW CREATE TABLE my_english_adventure_test.verb_review_sessions;

-- Inventario de posibles colisiones o restos de una aplicación parcial.
SELECT TABLE_NAME FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'my_english_adventure_test'
 AND TABLE_NAME IN ('learning_sessions','learning_session_questions','learning_session_events');
SELECT TABLE_NAME, COLUMN_NAME FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = 'my_english_adventure_test' AND TABLE_NAME = 'verb_review_sessions'
 AND COLUMN_NAME IN ('learning_session_id','learning_student_id');
SELECT TABLE_NAME, INDEX_NAME FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = 'my_english_adventure_test'
 AND INDEX_NAME IN ('uq_mea_assignment_owner','uq_mea_mastery_owner','uq_mea_review_session_verb');

-- Extensiones de solo lectura exclusivas del ensayo. Cero vínculos a otros esquemas.
SELECT COUNT(*) AS cross_schema_foreign_keys
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'my_english_adventure_test' AND REFERENCED_TABLE_NAME IS NOT NULL
 AND REFERENCED_TABLE_SCHEMA <> 'my_english_adventure_test';

SELECT CONSTRAINT_NAME, TABLE_NAME
FROM information_schema.TABLE_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = 'my_english_adventure_test'
 AND (CONSTRAINT_NAME LIKE 'fk_mea_%' OR CONSTRAINT_NAME LIKE 'ck_mea_%');

-- Baseline de cantidades: no muestra nombres, correos, contraseñas ni respuestas.
SELECT 'students' AS table_name, COUNT(*) AS row_count FROM my_english_adventure_test.students
UNION ALL SELECT 'daily_learning_assignments', COUNT(*) FROM my_english_adventure_test.daily_learning_assignments
UNION ALL SELECT 'daily_assignment_verbs', COUNT(*) FROM my_english_adventure_test.daily_assignment_verbs
UNION ALL SELECT 'student_learning_progress', COUNT(*) FROM my_english_adventure_test.student_learning_progress
UNION ALL SELECT 'student_verb_mastery', COUNT(*) FROM my_english_adventure_test.student_verb_mastery
UNION ALL SELECT 'verbs', COUNT(*) FROM my_english_adventure_test.verbs
UNION ALL SELECT 'verb_examples', COUNT(*) FROM my_english_adventure_test.verb_examples
UNION ALL SELECT 'verb_review_sessions', COUNT(*) FROM my_english_adventure_test.verb_review_sessions;

-- CHECKSUM es lectura; estas siete tablas no reciben columnas nuevas.
CHECKSUM TABLE my_english_adventure_test.students,
 my_english_adventure_test.daily_learning_assignments, my_english_adventure_test.daily_assignment_verbs,
 my_english_adventure_test.student_learning_progress, my_english_adventure_test.student_verb_mastery,
 my_english_adventure_test.verbs, my_english_adventure_test.verb_examples;

-- Huella de SOLO las ocho columnas originales de la tabla que sí recibirá columnas.
-- Si la capacidad de GROUP_CONCAT no alcanza, devuelve NULL: detenerse, no aceptar huella parcial.
SELECT COUNT(*) AS legacy_review_rows,
 CASE WHEN COUNT(*) = 0 OR COUNT(*) * 65 - 1 <= @@group_concat_max_len THEN
   SHA2(COALESCE(GROUP_CONCAT(SHA2(JSON_ARRAY(id, student_verb_mastery_id, session_type,
     review_date, completed_at, all_answers_correct, counts_for_mastery, mastery_counted_date), 256)
     ORDER BY id SEPARATOR ','), ''), 256)
 ELSE NULL END AS legacy_review_sha256
FROM my_english_adventure_test.verb_review_sessions;
