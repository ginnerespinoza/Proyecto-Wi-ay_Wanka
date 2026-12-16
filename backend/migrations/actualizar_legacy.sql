\set ON_ERROR_STOP on
-- Para instalaciones anteriores que ya contienen las tablas financieras.
BEGIN;
SET LOCAL search_path = public;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS baja_observaciones text;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS baja_en timestamptz;
\ir 2026_fix_fn_generar_cuotas.sql
\ir 2026_add_fn_es_segundo_domingo.sql
\ir 2026_add_fallida_transferencias.sql
\ir 0002_sesiones.sql
\ir 0003_reversion.sql
\ir 0004_permisos.sql
COMMIT;
