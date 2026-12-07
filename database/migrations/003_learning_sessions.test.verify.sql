-- PREPARADO, NO EJECUTADO. Solo lectura; usar DESPUES de aplicar en entorno autorizado.
-- Las consultas de anomalías devuelven cantidades, no respuestas ni datos personales.
SELECT TABLE_NAME, ENGINE, ROW_FORMAT, TABLE_COLLATION
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'my_english_adventure_test'
 AND TABLE_NAME IN ('learning_sessions','learning_session_questions','learning_session_events');

SELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE
FROM information_schema.TABLE_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = 'my_english_adventure_test'
 AND (TABLE_NAME IN ('learning_sessions','learning_session_questions','learning_session_events')
   OR CONSTRAINT_NAME LIKE '%mea%')
ORDER BY TABLE_NAME, CONSTRAINT_NAME;

SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = 'my_english_adventure_test'
 AND (TABLE_NAME IN ('learning_sessions','learning_session_questions','learning_session_events')
   OR INDEX_NAME LIKE '%mea%')
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

SHOW CREATE TABLE my_english_adventure_test.learning_sessions;
SHOW CREATE TABLE my_english_adventure_test.learning_session_questions;
SHOW CREATE TABLE my_english_adventure_test.learning_session_events;
SHOW CREATE TABLE my_english_adventure_test.verb_review_sessions;

-- Deben dar cero. Aplicar sobre sesiones creadas atómicamente por el futuro backend.
SELECT COUNT(*) AS sessions_with_wrong_question_count
FROM my_english_adventure_test.learning_sessions s
LEFT JOIN (SELECT session_id, COUNT(*) AS n FROM my_english_adventure_test.learning_session_questions GROUP BY session_id) q
 ON q.session_id = s.id WHERE COALESCE(q.n,0) <> s.question_count;

SELECT COUNT(*) AS sessions_with_wrong_event_revision
FROM my_english_adventure_test.learning_sessions s
LEFT JOIN (SELECT session_id, COUNT(*) AS n, MAX(event_sequence) AS last_sequence
 FROM my_english_adventure_test.learning_session_events GROUP BY session_id) e ON e.session_id = s.id
WHERE s.revision <> COALESCE(e.n,0) OR s.revision <> COALESCE(e.last_sequence,0);

SELECT COUNT(*) AS out_of_range_question_positions
FROM my_english_adventure_test.learning_session_questions q
JOIN my_english_adventure_test.learning_sessions s ON s.id = q.session_id
WHERE q.position_number >= s.question_count OR q.state_revision > s.revision;

SELECT COUNT(*) AS completed_sessions_with_pending_questions
FROM my_english_adventure_test.learning_sessions s
WHERE s.status = 'completed' AND EXISTS (
 SELECT 1 FROM my_english_adventure_test.learning_session_questions q WHERE q.session_id = s.id AND q.resolution = 'pending');

SELECT COUNT(*) AS completed_sessions_without_final_event
FROM my_english_adventure_test.learning_sessions s
LEFT JOIN my_english_adventure_test.learning_session_events e
 ON e.session_id = s.id AND e.event_sequence = s.revision
WHERE s.status = 'completed' AND (e.event_id IS NULL OR e.event_type <> 'session-completed');

SELECT COUNT(*) AS linked_review_owner_or_type_mismatch
FROM my_english_adventure_test.verb_review_sessions r
JOIN my_english_adventure_test.learning_sessions s ON s.id = r.learning_session_id
JOIN my_english_adventure_test.student_verb_mastery m ON m.id = r.student_verb_mastery_id
WHERE r.learning_session_id IS NOT NULL AND
 (s.student_id <> m.student_id OR s.student_id <> r.learning_student_id
  OR s.kind = 'assessment' OR s.review_session_type <> r.session_type
  OR (r.session_type = 'voluntary' AND r.counts_for_mastery <> 0));

-- Extensiones del ensayo: ninguna relación debe salir de esta base.
SELECT COUNT(*) AS cross_schema_foreign_keys
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'my_english_adventure_test' AND REFERENCED_TABLE_NAME IS NOT NULL
 AND REFERENCED_TABLE_SCHEMA <> 'my_english_adventure_test';

-- Esperado: once tablas y cero filas en las tres nuevas, antes de probar DML.
SELECT COUNT(*) AS base_tables FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'my_english_adventure_test' AND TABLE_TYPE = 'BASE TABLE';
SELECT 'learning_sessions' AS table_name, COUNT(*) AS row_count FROM my_english_adventure_test.learning_sessions
UNION ALL SELECT 'learning_session_questions', COUNT(*) FROM my_english_adventure_test.learning_session_questions
UNION ALL SELECT 'learning_session_events', COUNT(*) FROM my_english_adventure_test.learning_session_events;

-- Comparar cada cantidad con el resultado previo, no solo la suma total.
SELECT 'students' AS table_name, COUNT(*) AS row_count FROM my_english_adventure_test.students
UNION ALL SELECT 'daily_learning_assignments', COUNT(*) FROM my_english_adventure_test.daily_learning_assignments
UNION ALL SELECT 'daily_assignment_verbs', COUNT(*) FROM my_english_adventure_test.daily_assignment_verbs
UNION ALL SELECT 'student_learning_progress', COUNT(*) FROM my_english_adventure_test.student_learning_progress
UNION ALL SELECT 'student_verb_mastery', COUNT(*) FROM my_english_adventure_test.student_verb_mastery
UNION ALL SELECT 'verbs', COUNT(*) FROM my_english_adventure_test.verbs
UNION ALL SELECT 'verb_examples', COUNT(*) FROM my_english_adventure_test.verb_examples
UNION ALL SELECT 'verb_review_sessions', COUNT(*) FROM my_english_adventure_test.verb_review_sessions;

CHECKSUM TABLE my_english_adventure_test.students,
 my_english_adventure_test.daily_learning_assignments, my_english_adventure_test.daily_assignment_verbs,
 my_english_adventure_test.student_learning_progress, my_english_adventure_test.student_verb_mastery,
 my_english_adventure_test.verbs, my_english_adventure_test.verb_examples;

SELECT COUNT(*) AS legacy_review_rows,
 CASE WHEN COUNT(*) = 0 OR COUNT(*) * 65 - 1 <= @@group_concat_max_len THEN
   SHA2(COALESCE(GROUP_CONCAT(SHA2(JSON_ARRAY(id, student_verb_mastery_id, session_type,
     review_date, completed_at, all_answers_correct, counts_for_mastery, mastery_counted_date), 256)
     ORDER BY id SEPARATOR ','), ''), 256)
 ELSE NULL END AS legacy_review_sha256
FROM my_english_adventure_test.verb_review_sessions;

SELECT COUNT(*) AS legacy_reviews_with_unexpected_new_links
FROM my_english_adventure_test.verb_review_sessions
WHERE learning_session_id IS NOT NULL OR learning_student_id IS NOT NULL;
