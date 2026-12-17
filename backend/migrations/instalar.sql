\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = public;
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r','p','v','m','S')) THEN
    RAISE EXCEPTION 'La instalación requiere un esquema public vacío';
  END IF;
END $$;
\ir 0001_base.sql
\ir 2026_fix_fn_generar_cuotas.sql
\ir 2026_add_fn_es_segundo_domingo.sql
\ir 2026_add_fallida_transferencias.sql
CREATE TABLE public.version_esquema (
  version integer PRIMARY KEY,
  aplicada_en timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.version_esquema (version) VALUES (1);
\ir 0002_sesiones.sql
\ir 0003_reversion.sql
\ir 0004_permisos.sql
COMMIT;
