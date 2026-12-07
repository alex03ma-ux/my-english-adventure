# Migración 003: sesiones de aprendizaje

Estado: preparada, sin ejecutar SQL ni conectar a MariaDB. No es una autorización para aplicarla.
Base exclusiva: `my_english_adventure`. No se usa la ubicación protegida del módulo educativo.

## Evidencia y límites

El diccionario aportado desde phpMyAdmin confirma ocho tablas y sus unicidades.
Los tipos exactos, motores, claves y colaciones siguen pendientes de comprobación.
El esquema permitido `database/schema/002_review_mastery_schema.sql` se utiliza como
referencia de tipos, no como una migración previa. No ejecutar juntos 001 y 002.
El documento maestro tiene información anterior a las pantallas actuales; no se modifica.

Objetos preparados:

- `database/migrations/003_learning_sessions.preflight.sql`: únicamente lectura de metadatos.
- `database/migrations/003_learning_sessions.sql`: DDL incremental, bloqueado por defecto.
- `database/migrations/003_learning_sessions.verify.sql`: verificaciones posteriores de lectura.

## Correspondencia con los contratos aprobados

| Objeto | Responsabilidad |
|---|---|
| `learning_sessions` | Cabecera de sesión, estudiante, curso, nivel, tipo, banco, intento, política versionada, revisión y posición actual. |
| `learning_session_questions` | Preguntas ordenadas, copias históricas y proyección reconstruible de respuestas y ayudas. |
| `learning_session_events` | Comandos aceptados, orden, fechas y resultado de comprobación; historial de solo anexado. |
| `verb_review_sessions` | Sigue siendo el historial por verbo y tipo de repaso que determina el cómputo de dominio. |

No se crean otras tablas de estudiantes, asignaciones, progreso, aprobación o dominio.
Una evaluación pertenece a `daily_learning_assignments`. Su banco y número de intento
no se reutilizan como identidad de una práctica voluntaria. Los repasos pueden mezclar
lecciones y bancos; esa procedencia se guarda en cada pregunta.

La aplicación debe mapear tipos camelCase a columnas snake_case explícitamente.
`definition_json` contiene el objeto `SessionDefinition` SIN `questions`; estas se
reconstruyen desde `snapshot_json` ordenando por `position_number` (base cero).
La copia de pregunta conserva el objeto `QuestionDefinition` completo: enunciado,
oración inglesa, traducción, opciones en su orden original, solución, pistas,
explicación y versión del corrector. `command_json` conserva el `SessionCommand`
completo; `answer_outcome` conserva el resultado derivado de `AcceptedEvent`.
`occurred_at` y `received_at` se interpretan como UTC, con precisión de milisegundos.

Los identificadores de sesión, pregunta y evento se conservan exactamente y usan
`VARCHAR(200)` con colación binaria. Se admiten identificadores de los contratos,
no se presupone que todos sean UUID. Los IDs de estudiantes, asignaciones y verbos
existentes son numéricos según la referencia: se exige verificar BIGINT UNSIGNED.
Los IDs sintéticos de pruebas no se insertan en MariaDB. `source_verb_key` y la copia
JSON conservan la clave educativa, por ejemplo `go`; `verb_id` debe resolverse contra
el catálogo existente, sin inventar una conversión de texto a número.

## Cambios a tablas existentes

1. Índice único `(id, student_id)` en `daily_learning_assignments`: permite el FK
   compuesto que impide asociar una evaluación a la asignación de otra persona.
2. Índice único `(id, student_id)` en `student_verb_mastery`: permite verificar que
   el dominio vinculado a un repaso pertenece al mismo estudiante de la sesión.
3. Dos columnas nullable en `verb_review_sessions`: `learning_session_id` y
   `learning_student_id`; índices y FK compuestos vinculan sesión, estudiante y tipo.
   Los registros anteriores permanecen sin vínculo; no se rellenan con datos supuestos.
4. Se conserva sin cambios `uq_mastery_one_per_day` o su equivalente real.
   Un repaso voluntario nuevo vinculado no puede tener `counts_for_mastery = 1`.

`review_session_type` en la nueva cabecera traduce los nombres del contrato a los
valores existentes `scheduled`/`voluntary`. Su tipo y colación deben coincidir con la
columna referenciada: esta propuesta espera `utf8mb4_unicode_ci` según la referencia.
Si la base real difiere, detenerse y adaptar el diseño con autorización; no convertirla
automáticamente. El resto de las columnas nuevas usa `utf8mb4_bin`.

## Integridad, concurrencia e idempotencia

- Una sola evaluación activa por asignación mediante una columna generada nullable
  y un índice único. Para empezar otra, primero debe terminarse la actual. El contrato
  actual no contempla abandono; no se añade esa regla en esta migración.
- Intento único por asignación; pregunta y posición únicas por sesión.
- Evento único por `(session_id, event_id)` y secuencia única por sesión.
- FK compuesto impide que un evento señale una pregunta de otra sesión.
- La respuesta incorrecta es un evento `answer-submitted` con resultado `answer-error`;
  no se inserta otro evento de error que duplique el intento.
- CHECK mantiene coherencia local de conteos, ayudas y resolución. Una solución revelada
  no es acierto; una pregunta independiente no tiene pistas ni transcripción.
- El backend futuro debe hacer compare-and-swap de `revision` con la revisión esperada
  y guardar evento, proyecciones y nueva revisión en UNA transacción InnoDB.
  Cero filas actualizadas significa conflicto; nunca sobrescribir con el último cliente.
- El reenvío de un ID conocido se compara semánticamente con el comando histórico.
  Si coincide, devuelve su confirmación sin sumar conteos; si difiere, devuelve conflicto.
  No utilizar `REPLACE`, `INSERT IGNORE` ni un upsert que reescriba eventos.
- Los hashes son SHA-256 de los bytes UTF-8 EXACTOS del JSON almacenado, calculados
  antes de enviarlo al servidor SQL. Verifican consistencia de la copia, no autorización
  ni equivalencia semántica de JSON con distinto orden de propiedades.
- Los campos históricos y eventos no se actualizan después de aceptarse. Esto exige
  API y permisos de columnas adecuados: no se crean usuarios, GRANT ni triggers aquí.
  Un usuario con permisos generales de UPDATE podría alterar copia y hash a la vez.

Las restricciones DDL no reemplazan al coordinador de eventos. El futuro backend debe
validar el contrato completo, JSON y columnas proyectadas, propietario autenticado,
rangos numéricos seguros de JavaScript, orden continuo, número de preguntas, bloqueo de
resueltas, coherencia del catálogo, ayudas solicitadas y finalización. Ningún CHECK
puede verificar por sí solo todos los invariantes entre filas o la identidad del JWT.
No publicar respuestas canónicas ni copias internas completas como DTO público.

## Progreso y reglas educativas

La política aprobada `day-one-independent-v1` conserva 12/15. No hay triggers que
desbloqueen días ni sumen sesiones de dominio. La aprobación se calculará con preguntas
del mismo intento finalizado y actualizará asignación y `student_learning_progress`
atómicamente en una etapa posterior. Un intento peor no revoca una aprobación previa.

Se prepara evidencia por verbo y tiempo (errores, pistas, transcripción, reveladas),
sin declarar cuándo queda superada una dificultad. La elegibilidad de un repaso
programado para sumar dominio sigue pendiente de aprobación; no se crea una regla nueva.
Los vínculos voluntarios obligan a `counts_for_mastery = 0`. La migración tampoco cambia
el calendario ni los intervalos 1, 3, 7, 14 y 30 días.

## Índices y consultas

Los índices de sesión cubren estudiante/tipo/estado/actualización para reanudar y
estudiante/fecha para historial. Los índices de pregunta cubren sesión/posición y
verbo/tiempo/resolución para localizar evidencia, uniéndola al estudiante por sesión.
El índice de eventos por pregunta/secuencia permite reconstruir errores y apoyos.
No se crea una tabla paralela de dificultades: se derivan del historial y sus estados.
La resolución no incluye todos los errores históricos; las consultas deben considerar
también `errors`, `hints_used` y `transcript_used`, no solo `resolution`.
Validar los planes con EXPLAIN en el entorno aislado antes de añadir más índices.

## Precondiciones y autorización de aplicación

1. Ejecutar únicamente el archivo preflight después de autorizar la lectura. Guardar
   sus salidas sin datos personales y revisar SHOW CREATE TABLE, claves, tipos y motores.
2. Confirmar versión MariaDB >=10.4, cliente con soporte DELIMITER y bloque anónimo,
   InnoDB, páginas >=16 KiB, FK y CHECK activados, ausencia de particiones
   incompatibles y objetos reservados para 003. Los CHECK no deben estar deshabilitados.
3. Confirmar claves existentes y que no hay triggers o procesos que dependan de listas
   posicionales de columnas. No modificar esos procesos dentro de esta migración.
4. Ensayar en servidor aislado con el MISMO nombre de base, sin acceso a otros proyectos.
   El script contiene el nombre explícito por seguridad. Nunca sustituirlo para apuntar
   a una base existente de otro proyecto.
5. Disponer de respaldo validado, espacio libre, ventana de mantenimiento y autorización
   separada de aplicación. Detener escritores y procesos DDL durante respaldo y migración.

El bloque comprueba precondiciones y se detiene antes del primer ALTER si fallan.
Las variables LOCALES `v_apply_authorized` y `v_backup_verified` se declaran con
`DEFAULT FALSE` en el propio bloque. Tras aprobación de aplicación y respaldo ensayado,
el operador deberá cambiar explícitamente AMBOS valores locales a TRUE en el bloque
que va a ejecutar. No establecer variables `@mea_003_*` en una ejecución anterior:
se ignoran, y phpMyAdmin podría usar otra conexión. El archivo distribuido permanece
bloqueado con los dos valores FALSE. Son una barrera contra accidentes, no un mecanismo de permisos o una prueba
automática de que el respaldo sea recuperable. Las precondiciones no sustituyen la
revisión de metadatos ni las pruebas de compatibilidad sobre la versión exacta.

### Modo estricto exclusivo de la conexión de migración

La responsable informó MariaDB 10.4.32, FK=1, CHECK=1, páginas=16384 y modo estricto
inactivo en las primeras consultas de phpMyAdmin. No se verificó mediante conexión
del asistente. Esto no autoriza eliminar la comprobación de modo estricto.

El bloque conserva `@@SESSION.sql_mode` antes de cualquier ajuste. Después de las
confirmaciones, base y versión, añade `STRICT_TRANS_TABLES` solo si falta, conservando
los modos anteriores. La precondición original se ejecuta DESPUÉS de esa inicialización
y sigue bloqueando si no se consigue modo estricto. No hay SET GLOBAL, modificaciones
del servidor ni cambios en otros proyectos.

Todo ocurre dentro de una sola instrucción `BEGIN NOT ATOMIC`; el modo y las
confirmaciones no dependen de una petición anterior de phpMyAdmin. Usar el bloque
completo con un cliente compatible con DELIMITER; no ejecutarlo línea por línea.
Al terminar se restaura el valor original. Un `EXIT HANDLER FOR SQLEXCEPTION` también
lo restaura si fue ajustado y propaga el error con RESIGNAL. Antes de tocarlo, los
bloqueos de autorización o base incorrecta no requieren restauración.
Si la conexión se pierde, termina esa sesión; si la propia restauración produce un
error, no reutilizar la conexión y registrar el incidente. Un error de sintaxis previo
a entrar al bloque no ejecuta su inicialización. Ninguna restauración del modo SQL
revierte cambios DDL ya confirmados.

### Conexiones del backend

`MyEnglishAdventureConnectionFactory` centraliza las cinco aperturas de Program.cs.
Comprueba que la configuración selecciona exclusivamente `my_english_adventure`
ANTES de abrir, sin mostrar la cadena de conexión. Mantiene pooling y exige
ConnectionReset=true. No modifica archivos de credenciales ni sus valores originales.

`DatabaseSessionInitializer` se ejecuta después de CADA OpenAsync, comprueba
`SELECT DATABASE(), @@SESSION.sql_mode`, configura el modo de sesión con un parámetro
y vuelve a consultar base y modos. Debe conservar todos los modos anteriores e incluir
STRICT_TRANS_TABLES; si falla apertura, consulta, configuración o verificación, descarta
la conexión y no la entrega al endpoint. Se inicializan también conexiones reutilizadas.
No se confía en una inicialización única al arrancar ni en el estado residual del pool.
La siguiente extracción del pool se restablece y vuelve a inicializarse. No se cambia
el modo global ni se alteran conexiones independientes de otras aplicaciones.

El manejo HTTP existente de configuración ausente y errores se conserva. Las sentencias
de registro, hashing, JWT, consultas, commit y rollback no cambian. La comprobación de
regresión de esos flujos contra MariaDB está pendiente; compilar no equivale a probarlos.

## Respaldo y ensayo de restauración (no realizados)

El respaldo de código aprobado anteriormente NO sustituye a un respaldo de MariaDB.
La copia de base incluye datos personales y hashes: requiere autorización específica,
ubicación privada cifrada, acceso limitado y no debe incorporarse a Git ni al chat.

Cuando se autorice, un operador puede exportar exclusivamente esta base con phpMyAdmin
en modo personalizado (estructura y datos, índices, FK, triggers y objetos necesarios)
o con `mariadb-dump` compatible con la versión instalada. No exportar todas las bases.
Para ocho tablas InnoDB, usar snapshot consistente, sin escritores ni DDL concurrente.
En una plantilla de comando, utilizar `--single-transaction --quick --routines --events
--triggers --hex-blob --complete-insert --databases my_english_adventure` y un archivo
privado de salida. La contraseña se introduce de forma interactiva o por un mecanismo
seguro autorizado; nunca incrustada en argumentos, scripts o documentación.
Los lectores/escritores externos deben seguir detenidos durante el ensayo de aplicación.

Comprobar código de salida, tamaño razonable y hash SHA-256 del archivo. Restaurarlo
en el servidor aislado, verificar las ocho tablas, sus definiciones, cantidades totales
y relaciones sin mostrar registros. Confirmar que el cliente restaura correctamente
la columna generada `mastery_counted_date` y sus índices. Solo un ensayo satisfactorio
permite marcar el respaldo como verificado. No habilitar tareas programadas restauradas
que puedan escribir o conectarse a servicios externos durante el ensayo.

## Aplicación por pasos y fallos

El script agrupa instrucciones en `BEGIN NOT ATOMIC` para detener la ejecución al
primer error. NO es una transacción: CREATE/ALTER pueden confirmar implícitamente,
incluso si una instrucción posterior falla. No rodearlo con START TRANSACTION/ROLLBACK
ni usar opciones que continúen tras errores. No se ofrece un rollback automático.

Registrar, fuera de secretos y datos personales, cada paso completado:

1. Índices de propietario en asignaciones y dominio.
2. Tabla learning_sessions.
3. Tabla learning_session_questions.
4. Tabla learning_session_events.
5. Columnas, índices, CHECK y FK en verb_review_sessions.

Mantener la aplicación en mantenimiento hasta verificar todos los pasos. Ejecutar el
archivo verify solo tras completar el esquema. Inmediatamente después de migrar, las
tres tablas nuevas deben estar vacías y el historial anterior no debe haberse alterado.
No se ejecuta ninguna inserción o backfill de datos históricos.

Ante fallo: detenerse, conservar error y metadatos, no reejecutar todo el script.
La detección de objetos existentes impide enmascarar un estado parcial con IF NOT EXISTS.
Elegir con aprobación entre completar el paso fallido tras corregir la causa o revertir
los objetos nuevos siguiendo el registro exacto de cambios.

Si NO hubo escrituras nuevas: en el entorno de ensayo, retirar primero solo los FK,
CHECK, índices y columnas añadidos a verb_review_sessions; después eventos, preguntas,
sesiones y finalmente los dos índices de propietario añadidos. Verificar previamente
que no haya dependencias nuevas y que las tres tablas tengan CERO filas reales; no
utilizar estimaciones TABLE_ROWS para decidirlo. No tocar columnas o índices anteriores.
Toda compensación también realiza DDL y puede fallar: requiere plan revisado y autorización.

Si YA hubo escrituras: no borrar tablas, columnas ni enlaces. Obtener otro respaldo,
preservar sesiones y eventos nuevos y diseñar recuperación hacia delante. Restaurar
un respaldo anterior sobre producción sin reconciliación perdería trabajo posterior.
Si se elige restauración completa, ensayarla primero y aprobar expresamente el corte
temporal y la recuperación de cambios posteriores; nunca restaurar encima por defecto.

## Casos de integridad pendientes de ejecución

Usar solo cuentas y verbos sintéticos de un servidor de ensayo autorizado. No crear
fixtures en producción. Los DML de cada caso pueden revertirse; la migración DDL no.

| Caso | Resultado esperado / límite |
|---|---|
| Aplicar con confirmaciones locales FALSE o en base incorrecta | SIGNAL antes de cualquier ALTER; variables @ anteriores no habilitan el bloque. |
| Tipos, motores, colaciones o claves distintos | Bloqueo; revisión sin conversión automática. |
| Aplicación parcial y reejecución | Bloqueo por objetos existentes; inventario para recuperación. |
| Evaluación con asignación de otro estudiante | Rechazo por FK compuesto. |
| Dos conexiones crean intento del mismo número o dos evaluaciones activas | Solo una confirma por índice único. |
| Pregunta o posición duplicada en una sesión | Rechazo por PK/UNIQUE. |
| Evento para pregunta de otra sesión | Rechazo por FK compuesto. |
| Reenvío del mismo ID de evento | UNIQUE impide duplicar; API compara contenido y devuelve confirmación. |
| Dos IDs para una misma secuencia | Rechazo por UNIQUE. |
| Revisión obsoleta de otra conexión | CAS afecta cero filas; rollback del lote completo por API. |
| Lote con evento válido y otro inválido | Transacción DML revierte evento y proyección; no medias escrituras. |
| JSON inválido, hash incorrecto o identidad de evento distinta | Rechazo por CHECK. |
| Conteos negativos, errores mayores que intentos, cuarta pista | Rechazo por tipos/CHECK. |
| Independiente con transcripción o pistas; revelada sin tres pistas | Rechazo por CHECK. |
| Política Día 1 distinta de 12/15 con la misma versión | Rechazo por CHECK. |
| Recargar una sesión parcial | Igual banco, orden, contenido, eventos y estado al rehidratar. |
| Cambiar banco de catálogo después de crear sesión | Copias históricas conservadas; API no las reescribe. |
| Repaso vinculado a dominio de otro estudiante o a assessment | Rechazo por FK compuestos. |
| Voluntario vinculado con counts_for_mastery=1 | Rechazo por CHECK; no cambia progreso ni dominio. |
| Segundo resultado del mismo verbo en la misma práctica | Rechazo por UNIQUE nuevo. |
| Dos sesiones computables del mismo verbo y fecha | Rechazo por índice único existente. |
| Resultado 11/15 frente a 12/15 en un intento | API no aprueba/aprueba; sin sumar intentos. No hay desbloqueo SQL automático. |
| Repaso programado | Se puede registrar sin decidir nueva elegibilidad de dominio. |
| Fallo después de cada paso DDL | Reconocer estado parcial y ensayar compensación/restauración sin asumir rollback. |
| Sesión inicialmente sin modo estricto | Añadir STRICT_TRANS_TABLES, conservar los demás modos y superar la validación original. |
| Finalización o excepción DDL controlada | Restaurar sql_mode original y propagar el error en el segundo caso; sin cambios globales. |
| Nueva ejecución de phpMyAdmin con otra conexión | Confirmaciones locales vuelven a FALSE; nunca heredar una autorización previa. |
| Conexiones nuevas y reutilizadas del backend | Verificar base y modo en cada apertura, antes de cualquier SQL de negocio. |
| Inicialización del backend falla | Conexión descartada, sin consultas de negocio ni transacción iniciada. |

Las pruebas Vitest y TypeScript no ejecutan ni validan sintaxis SQL, FK o commits DDL.
La validación real de MariaDB, del cliente phpMyAdmin/CLI y de los casos anteriores
está pendiente de autorización para un entorno aislado. No se instalaron herramientas.

Pruebas sin MariaDB: `strict-sql-mode.test.ts` revisa estáticamente las barreras del
script y el cableado de endpoints. No valida ejecución SQL. El ejecutable
`backend/MyEnglishAdventure.ConnectionChecks` enlaza el inicializador real y utiliza
solo objetos DbConnection/DbCommand simulados en memoria; no carga secretos, no abre
sockets y no ejecuta SQL. No tiene PackageReference ni requiere un framework nuevo.
Se ejecuta con `dotnet run --project backend/MyEnglishAdventure.ConnectionChecks --no-restore`
después de preparar sus assets del SDK local. Sus 20 casos cubren preservación de modos,
apertura repetida, base incorrecta, errores de lectura/escritura, cancelación y limpieza.

## Fuentes técnicas consultadas

- https://mariadb.com/docs/server/reference/sql-statements/transactions/sql-statements-that-cause-an-implicit-commit
- https://mariadb.com/docs/server/reference/sql-statements/programmatic-compound-statements/using-compound-statements-outside-of-stored-programs
- https://mariadb.com/docs/server/ha-and-performance/optimization-and-tuning/optimization-and-indexes/foreign-keys
- https://mariadb.com/docs/server/reference/data-types/string-data-types/json
- https://mariadb.com/docs/server/clients-and-utilities/backup-restore-and-import-clients/mariadb-dump
