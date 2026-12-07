# Ensayo 003 exclusivo de my_english_adventure_test

Preparación del 7 de diciembre de 2026. No se ejecutó SQL ni se modificó ninguna base.
La validación de respaldo fue informada por la responsable: MariaDB 10.4.32, ocho
tablas, 52 columnas originales, 26 restricciones, dos CHECK, 26 componentes de índices,
ocho FK, siete registros y checksums coincidentes. No se repitió esa validación aquí.

## Archivos y diferencias

Los originales 003 permanecen intactos. No importarlos para este ensayo: seleccionar
otra base en phpMyAdmin no redirige sus nombres cualificados. Usar exclusivamente:

| Archivo en database/migrations/ | Cambios frente al original |
|---|---|
| `003_learning_sessions.test.preflight.sql` | Destino de todas las consultas cambiado a la copia de pruebas. Añade control de FK entre esquemas, nombres reservados, cantidades y huellas de datos agregadas. |
| `003_learning_sessions.test.sql` | Mismo DDL, precondiciones, restricciones y confirmaciones FALSE. Solo cambia el destino y añade tres salidas de diagnóstico de conexión y modo SQL. |
| `003_learning_sessions.test.verify.sql` | Mismas verificaciones dirigidas a pruebas. Añade conteos de tablas y registros, FK internas, huellas y enlaces históricos inicialmente NULL. |
| `003_learning_sessions.test.strict-mode.sql` | Nuevo diagnóstico sin DDL ni DML; éxito y excepción controlada en una conexión. Su autorización local también es FALSE. |

No se habilitan confirmaciones en los archivos preparados. Para una ejecución futura,
el operador deberá autorizar y cambiar solo los valores locales de la copia que vaya
a ejecutar. Ningún valor @ de otra petición habilita estos bloques.

## Permisos mínimos propuestos (no concedidos)

Usar una cuenta exclusiva, sin permisos globales ni acceso a otras bases. Un administrador
debe revisar su identidad y alcance; no es necesario compartir credenciales en el chat.
La preparación no incluye CREATE USER ni GRANT.

- Para lectura: SELECT sobre las ocho tablas de pruebas, y sobre las tres nuevas tras
  crearlas. Permite las verificaciones y sus metadatos visibles. No se muestran filas
  personales; las consultas de datos preparadas devuelven solo cantidades y huellas.
- Para migración: CREATE restringido a los tres nombres nuevos y ALTER en
  daily_learning_assignments, student_verb_mastery y verb_review_sessions de esta copia.
  Los índices se crean dentro de CREATE/ALTER, no mediante CREATE INDEX independiente.
- No se necesitan INSERT, UPDATE, DELETE, DROP, CREATE ROUTINE, EXECUTE de rutinas,
  FILE, GRANT OPTION, SUPER ni cambios globales para los comandos preparados.
  El bloque anónimo no crea una rutina persistente.
- En MariaDB REFERENCES no añade protección efectiva; las FK siguen siendo obligatorias.
- La consulta de information_schema.TRIGGERS puede ocultar objetos si la cuenta no tiene
  TRIGGER. No ampliar ese permiso para esta prueba: un administrador deberá confirmar
  separadamente el inventario y cualquier dependencia. Cero filas con visibilidad
  limitada no demuestra ausencia de triggers.
- Las pruebas posteriores de DML, compensación o restauración necesitan autorizaciones
  y permisos diferentes. No concederlos anticipadamente para este primer ensayo.

Se debe comprobar el alcance efectivo: en privilegios de esquema, los caracteres `_`
pueden funcionar como comodines según la forma de concesión. El administrador debe
usar un alcance exacto y verificarlo; este documento no proporciona un GRANT ejecutable.
No utilizar una cuenta administrativa para saltarse un error de permisos sin revisarlo.

## Paso 0: primera instrucción, únicamente lectura

Después de una nueva autorización, abrir la base de pruebas en phpMyAdmin 5.2.1,
pestaña SQL, y ejecutar primero solamente:

```sql
SELECT DATABASE() AS selected_database,
       DATABASE() = 'my_english_adventure_test' AS correct_database,
       VERSION() AS server_version,
       CONNECTION_ID() AS connection_id;
```

Esperado: selected_database exactamente my_english_adventure_test, correct_database=1
y server_version 10.4.32-MariaDB. Si no coincide, detenerse. No ejecutar USE ni cambiar
el destino del script para superar esta comprobación. Seleccionar correctamente desde
la interfaz y repetir la consulta después de autorizar la ejecución correspondiente.

## Paso 1: verificaciones previas

Importar o ejecutar completo `003_learning_sessions.test.preflight.sql`. Es de lectura:
SELECT, SHOW CREATE TABLE y CHECKSUM TABLE. No muestra correos, contraseñas o respuestas.
Revisar FK=1, CHECK=1, páginas=16384, tipos BIGINT UNSIGNED NOT NULL esperados y la
colación utf8mb4_unicode_ci de session_type. Las ocho tablas deben ser InnoDB y Dynamic.
La falta inicial de modo estricto no se corrige globalmente: se validará en el paso 2.

Detenerse si cross_schema_foreign_keys no es cero, faltan tablas o claves, aparecen
objetos de una aplicación parcial, o no se ven metadatos suficientes. No asumir que
una FK restaurada apunta al esquema de pruebas solo porque sus columnas coincidan.
Guardar de forma privada las salidas para comparar después:

- Cantidad por cada tabla original: suma esperada siete, si no hubo escrituras posteriores.
- CHECKSUM de las siete tablas que no reciben columnas nuevas; ningún resultado NULL.
- legacy_review_rows y legacy_review_sha256 de las ocho columnas originales del historial.
  Si la huella devuelve NULL, la capacidad de GROUP_CONCAT es insuficiente: detenerse.
- Definiciones de las 52 columnas, restricciones, claves e índices originales.

Las huellas son comprobaciones de conservación, no sustituyen al respaldo. No publicar
el dump ni filas personales. Evitar modificaciones concurrentes en la copia de pruebas.

## Paso 2: diagnóstico sin DDL en phpMyAdmin 5.2.1

Seleccionar la base de pruebas, pestaña Importar, formato SQL y codificación UTF-8.
Importar como una sola unidad el archivo strict-mode completo con DELIMITER y todos
los bloques. No ejecutarlo línea por línea ni dividirlo entre peticiones del navegador.
No asumir soporte del analizador por un mensaje de éxito parcial: verificar las salidas.

Primero, con v_diagnostic_authorized=FALSE, debe bloquearse con SQLSTATE 45000 antes
de ajustar el modo. Esta respuesta es intencional, no habilita ningún ensayo posterior.
Después de autorizar la prueba efectiva, usar una copia con solo esa confirmación TRUE.

Salidas esperadas de la ejecución habilitada, todas con el MISMO connection_id:

1. success-strict-active: strict_active=1, same_connection=1, global_mode_unchanged=1.
2. success-restored: original_mode_restored=1, same_connection=1 y global_mode_unchanged=1.
3. exception-strict-active: modo estricto activo con los mismos indicadores.
4. exception-restored: modo original restaurado, misma conexión y global sin cambios.
5. diagnostic-completed: expected_exception_observed=1 y todos los indicadores en 1.

Se genera deliberadamente SQLSTATE 45001. Un manejador interno restaura y usa RESIGNAL,
y un observador externo captura SOLO ese estado esperado. Por eso una prueba correcta
termina mostrando diagnostic-completed, sin un error no controlado final. Otros errores
se propagan y abortan. Este observador existe SOLO en el diagnóstico, no en la migración.
Si faltan salidas, el modo no se restaura, aparece otro error o phpMyAdmin no admite el
archivo completo, detenerse y conservar mensaje/código. No quitar los manejadores o
delimitadores para forzarlo. Una consulta en otra petición puede usar otra conexión y
no demuestra la restauración de la anterior.

## Paso 3: ensayo de la migración

No continuar automáticamente después del diagnóstico: presentar resultados y solicitar
autorización para aplicar DDL en la copia. El backend y las conexiones de la aplicación
no se cambian ni se utilizan para apuntar a esta base.

Importar únicamente `003_learning_sessions.test.sql`, completo. Primero, con ambas
confirmaciones FALSE, debe bloquearse antes del primer ALTER. Puede emitir migration-error
con same_connection=1, original_mode_restored=1 y global_mode_unchanged=1, seguido del
error de autorización esperado. Confirmar ausencia de objetos nuevos.

Para el ensayo DDL autorizado, utilizar una copia revisada donde solo
v_apply_authorized y v_backup_verified tengan DEFAULT TRUE. La base restaurada y el
respaldo validado deben seguir disponibles; no borrar esa evidencia. El archivo del
repositorio continúa bloqueado por defecto. No ejecutar el original de producción.

Esperado: migration-strict-active antes del primer ALTER, luego migration-completed
con modo restaurado; same_connection=1 y global_mode_unchanged=1. Ante error controlado,
el manejador restaura y vuelve a lanzar el error; no lo convierte en éxito. Si falla la
restauración o se pierde la conexión, detenerse y no reutilizarla sin verificar su estado.

## Paso 4: verificación posterior y conservación

Importar `003_learning_sessions.test.verify.sql` solo tras completar todos los pasos DDL.
Esperado: once tablas, tres nuevas vacías, cero anomalías y cero FK hacia otros esquemas.
Las nuevas tablas usan InnoDB, Dynamic y utf8mb4_bin. Las ocho originales conservan su
colación; el tipo puente de repaso conserva utf8mb4_unicode_ci para sus FK compuestas.

Comparar cada conteo de las ocho tablas, los siete CHECKSUM y la huella de columnas
originales de verb_review_sessions con el paso 1. Deben coincidir. Las dos columnas
nuevas del historial deben ser NULL en todos los registros previos.
No comparar CHECKSUM completo de verb_review_sessions: agregar columnas puede cambiarlo.
Los totales de restricciones/índices aumentarán; comprobar que se conservan los 26
objetos originales y los 26 componentes de índices, además de las ampliaciones previstas.
Las 52 columnas originales deben conservar sus propiedades; en esas ocho tablas habrá
54 columnas tras añadir las dos nuevas. No contar las columnas de las tablas nuevas
dentro de esa comparación.

No insertar fixtures en este primer ensayo. Las pruebas de duplicados, concurrencia,
dominio, 12/15 y guardado parcial sobre datos sintéticos se autorizarán por separado.
El DDL no desbloquea lecciones, no actualiza progreso y no implementa reglas pedagógicas.

## Errores y recuperación

Una ejecución puede dejar objetos parciales porque CREATE/ALTER realizan commits
implícitos; BEGIN NOT ATOMIC no promete rollback DDL. Ante cualquier error:

1. Detenerse, guardar el mensaje y las salidas de conexión/modo; no repetir el archivo.
2. Revisar solo metadatos de la copia para identificar el último paso completado.
3. Mantener intacto el respaldo validado y no modificar ninguna otra base.
4. Solicitar autorización para restaurar la copia o aplicar una compensación revisada.

No se incluyen DROP, TRUNCATE, restauraciones ni GRANT en los archivos del ensayo.
Una pérdida de conexión, timeout o resultado incompleto nunca equivale a migración exitosa.

## Límites de validación

La revisión de texto y hashes no prueba ejecución SQL ni comportamiento de MariaDB.
No se ejecutaron estos archivos. La compatibilidad específica de phpMyAdmin 5.2.1 y
MariaDB 10.4.32 sigue pendiente del diagnóstico y del ensayo autorizados. Se consultó
la documentación pública disponible de phpMyAdmin 5.2.0 (la URL versionada 5.2.1 no
estaba accesible); no se supone por ello que se haya probado la instalación local.

Fuentes:

- https://docs.phpmyadmin.net/en/release_5_2_0/import_export.html
- https://mariadb.com/docs/server/reference/sql-statements/programmatic-compound-statements/using-compound-statements-outside-of-stored-programs
- https://mariadb.com/docs/server/reference/sql-statements/data-definition/alter/alter-table
- https://mariadb.com/docs/server/reference/sql-statements/account-management-sql-statements/grant
