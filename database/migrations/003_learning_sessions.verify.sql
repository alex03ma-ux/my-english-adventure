-- PREPARADO, NO EJECUTADO. Solo lectura; usar DESPUES de aplicar en entorno autorizado.
-- Las consultas de anomalías devuelven cantidades, no respuestas ni datos personales.
SELECT TABLE_NAME, ENGINE, ROW_FORMAT, TABLE_COLLATION
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'my_english_adventure'
 AND TABLE_NAME IN ('learning_sessions','learning_session_questions','learning_session_events');

SELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE
FROM information_schema.TABLE_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = 'my_english_adventure'
 AND (TABLE_NAME IN ('learning_sessions','learning_session_questions','learning_session_events')
   OR CONSTRAINT_NAME LIKE '%mea%')
ORDER BY TABLE_NAME, CONSTRAINT_NAME;

SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, SEQ_IN_INDEX, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = 'my_english_adventure'
 AND (TABLE_NAME IN ('learning_sessions','learning_session_questions','learning_session_events')
   OR INDEX_NAME LIKE '%mea%')
ORDER BY TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX;

SHOW CREATE TABLE my_english_adventure.learning_sessions;
SHOW CREATE TABLE my_english_adventure.learning_session_questions;
SHOW CREATE TABLE my_english_adventure.learning_session_events;
SHOW CREATE TABLE my_english_adventure.verb_review_sessions;

-- Deben dar cero. Aplicar sobre sesiones creadas atómicamente por el futuro backend.
SELECT COUNT(*) AS sessions_with_wrong_question_count
FROM my_english_adventure.learning_sessions s
LEFT JOIN (SELECT session_id, COUNT(*) AS n FROM my_english_adventure.learning_session_questions GROUP BY session_id) q
 ON q.session_id = s.id WHERE COALESCE(q.n,0) <> s.question_count;

SELECT COUNT(*) AS sessions_with_wrong_event_revision
FROM my_english_adventure.learning_sessions s
LEFT JOIN (SELECT session_id, COUNT(*) AS n, MAX(event_sequence) AS last_sequence
 FROM my_english_adventure.learning_session_events GROUP BY session_id) e ON e.session_id = s.id
WHERE s.revision <> COALESCE(e.n,0) OR s.revision <> COALESCE(e.last_sequence,0);

SELECT COUNT(*) AS out_of_range_question_positions
FROM my_english_adventure.learning_session_questions q
JOIN my_english_adventure.learning_sessions s ON s.id = q.session_id
WHERE q.position_number >= s.question_count OR q.state_revision > s.revision;

SELECT COUNT(*) AS completed_sessions_with_pending_questions
FROM my_english_adventure.learning_sessions s
WHERE s.status = 'completed' AND EXISTS (
 SELECT 1 FROM my_english_adventure.learning_session_questions q WHERE q.session_id = s.id AND q.resolution = 'pending');

SELECT COUNT(*) AS completed_sessions_without_final_event
FROM my_english_adventure.learning_sessions s
LEFT JOIN my_english_adventure.learning_session_events e
 ON e.session_id = s.id AND e.event_sequence = s.revision
WHERE s.status = 'completed' AND (e.event_id IS NULL OR e.event_type <> 'session-completed');

SELECT COUNT(*) AS linked_review_owner_or_type_mismatch
FROM my_english_adventure.verb_review_sessions r
JOIN my_english_adventure.learning_sessions s ON s.id = r.learning_session_id
JOIN my_english_adventure.student_verb_mastery m ON m.id = r.student_verb_mastery_id
WHERE r.learning_session_id IS NOT NULL AND
 (s.student_id <> m.student_id OR s.student_id <> r.learning_student_id
  OR s.kind = 'assessment' OR s.review_session_type <> r.session_type
  OR (r.session_type = 'voluntary' AND r.counts_for_mastery <> 0));
