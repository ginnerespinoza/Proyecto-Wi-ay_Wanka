ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS version_sesion integer NOT NULL DEFAULT 1;

CREATE OR REPLACE FUNCTION invalidar_sesion_usuario() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.estado_id IS DISTINCT FROM OLD.estado_id OR NEW.password_hash IS DISTINCT FROM OLD.password_hash THEN
    NEW.version_sesion := OLD.version_sesion + 1;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER invalidar_sesion_usuario
BEFORE UPDATE OF estado_id, password_hash ON usuarios
FOR EACH ROW EXECUTE FUNCTION invalidar_sesion_usuario();

CREATE OR REPLACE FUNCTION invalidar_sesion_rol() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    UPDATE usuarios SET version_sesion = version_sesion + 1 WHERE id = OLD.usuario_id;
  END IF;
  IF TG_OP <> 'DELETE' THEN
    UPDATE usuarios SET version_sesion = version_sesion + 1 WHERE id = NEW.usuario_id;
  END IF;
  RETURN NULL;
END $$;

CREATE OR REPLACE TRIGGER invalidar_sesion_rol
AFTER INSERT OR UPDATE OR DELETE ON usuarios_roles
FOR EACH ROW EXECUTE FUNCTION invalidar_sesion_rol();

CREATE OR REPLACE FUNCTION invalidar_sesiones_del_rol() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  anteriores smallint;
  nuevos smallint;
BEGIN
  IF TG_TABLE_NAME = 'roles' THEN
    anteriores := OLD.id;
    nuevos := NEW.id;
  ELSE
    IF TG_OP <> 'INSERT' THEN anteriores := OLD.rol_id; END IF;
    IF TG_OP <> 'DELETE' THEN nuevos := NEW.rol_id; END IF;
  END IF;
  UPDATE usuarios SET version_sesion=version_sesion+1
    WHERE id IN (SELECT usuario_id FROM usuarios_roles WHERE rol_id IN (anteriores,nuevos));
  RETURN NULL;
END $$;

CREATE OR REPLACE TRIGGER invalidar_sesiones_permisos
AFTER INSERT OR UPDATE OR DELETE ON roles_permisos
FOR EACH ROW EXECUTE FUNCTION invalidar_sesiones_del_rol();

CREATE OR REPLACE TRIGGER invalidar_sesiones_estado_rol
AFTER UPDATE OF codigo, estado_id ON roles
FOR EACH ROW WHEN (OLD.codigo IS DISTINCT FROM NEW.codigo OR OLD.estado_id IS DISTINCT FROM NEW.estado_id)
EXECUTE FUNCTION invalidar_sesiones_del_rol();

CREATE TABLE IF NOT EXISTS version_esquema (version integer PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now());
INSERT INTO version_esquema(version) VALUES (2) ON CONFLICT DO NOTHING;
