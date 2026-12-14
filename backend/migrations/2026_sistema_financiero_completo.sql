-- ============================================================
-- WIÑAY WANKA — MIGRACIÓN SISTEMA FINANCIERO COMPLETO
-- Ejecutar en pgAdmin sobre la base de datos existente
-- ============================================================

-- ============================================================
-- 1. TIPOS DE MOVIMIENTO — agregar RETIRO y TRANSFERENCIA
-- ============================================================
INSERT INTO tipos_movimiento (codigo, nombre) VALUES
  ('RETIRO',       'Retiro')        ON CONFLICT (codigo) DO NOTHING;
INSERT INTO tipos_movimiento (codigo, nombre) VALUES
  ('TRANSFERENCIA','Transferencia') ON CONFLICT (codigo) DO NOTHING;

-- ============================================================
-- 2. ESTADOS GENERALES — agregar BLOQUEADA, CANCELADA
-- ============================================================
INSERT INTO estados_generales (codigo, nombre) VALUES
  ('BLOQUEADA',  'Bloqueada')  ON CONFLICT (codigo) DO NOTHING;
INSERT INTO estados_generales (codigo, nombre) VALUES
  ('CANCELADA',  'Cancelada')  ON CONFLICT (codigo) DO NOTHING;
INSERT INTO estados_generales (codigo, nombre) VALUES
  ('PENDIENTE',  'Pendiente')  ON CONFLICT (codigo) DO NOTHING;

-- ============================================================
-- 3. TABLA: cuentas_ahorro (reemplaza la migración anterior)
-- ============================================================
CREATE TABLE IF NOT EXISTS cuentas_ahorro (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    socio_id        UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
    numero_cuenta   VARCHAR(20) NOT NULL UNIQUE,
    tipo            VARCHAR(20) NOT NULL DEFAULT 'AHORRO'
                    CHECK (tipo IN ('AHORRO','PLAZO_FIJO')),
    saldo           NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (saldo >= 0),
    tasa_interes    NUMERIC(6,4) NOT NULL DEFAULT 0.0025, -- 0.25% mensual
    estado_id       INTEGER NOT NULL REFERENCES estados_generales(id)
                    DEFAULT (SELECT id FROM estados_generales WHERE codigo='ACTIVO'),
    fecha_apertura  DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_cierre    DATE,
    observaciones   TEXT,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cuentas_ahorro_socio ON cuentas_ahorro(socio_id);
CREATE INDEX IF NOT EXISTS idx_cuentas_ahorro_numero ON cuentas_ahorro(numero_cuenta);

-- ============================================================
-- 4. TABLA: cuentas_corriente
-- ============================================================
CREATE TABLE IF NOT EXISTS cuentas_corriente (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    socio_id        UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
    numero_cuenta   VARCHAR(20) NOT NULL UNIQUE,
    saldo           NUMERIC(14,2) NOT NULL DEFAULT 0,
    limite_sobregiro NUMERIC(14,2) NOT NULL DEFAULT 0,
    estado_id       INTEGER NOT NULL REFERENCES estados_generales(id)
                    DEFAULT (SELECT id FROM estados_generales WHERE codigo='ACTIVO'),
    fecha_apertura  DATE NOT NULL DEFAULT CURRENT_DATE,
    fecha_cierre    DATE,
    observaciones   TEXT,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cuentas_corriente_socio ON cuentas_corriente(socio_id);
CREATE INDEX IF NOT EXISTS idx_cuentas_corriente_numero ON cuentas_corriente(numero_cuenta);

-- ============================================================
-- 5. TABLA: movimientos_cuenta (extracto bancario unificado)
-- ============================================================
CREATE TABLE IF NOT EXISTS movimientos_cuenta (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cuenta_id       UUID NOT NULL,
    tipo_cuenta     VARCHAR(20) NOT NULL CHECK (tipo_cuenta IN ('AHORRO','CORRIENTE')),
    tipo_mov_id     INTEGER NOT NULL REFERENCES tipos_movimiento(id),
    monto           NUMERIC(14,2) NOT NULL CHECK (monto > 0),
    saldo_anterior  NUMERIC(14,2) NOT NULL,
    saldo_posterior NUMERIC(14,2) NOT NULL,
    descripcion     VARCHAR(300) NOT NULL,
    referencia      VARCHAR(100),           -- número de operación
    cuenta_destino_id UUID,                 -- para transferencias
    tipo_cuenta_destino VARCHAR(20),
    canal           VARCHAR(30) DEFAULT 'OFICINA'
                    CHECK (canal IN ('OFICINA','PORTAL_WEB','APP_MOVIL','CAJERO')),
    registrado_por  UUID REFERENCES usuarios(id),
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mov_cuenta_id ON movimientos_cuenta(cuenta_id);
CREATE INDEX IF NOT EXISTS idx_mov_cuenta_fecha ON movimientos_cuenta(creado_en DESC);

-- ============================================================
-- 6. TABLA: tarjetas
-- ============================================================
CREATE TABLE IF NOT EXISTS tarjetas (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    socio_id        UUID NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
    cuenta_id       UUID,                   -- cuenta asociada (ahorro o corriente)
    tipo_cuenta     VARCHAR(20) CHECK (tipo_cuenta IN ('AHORRO','CORRIENTE')),
    tipo_tarjeta    VARCHAR(20) NOT NULL CHECK (tipo_tarjeta IN ('DEBITO','CREDITO')),
    numero_tarjeta  VARCHAR(19) NOT NULL UNIQUE, -- formato: XXXX XXXX XXXX XXXX
    numero_enmascarado VARCHAR(19) NOT NULL,     -- **** **** **** 1234
    titular         VARCHAR(120) NOT NULL,
    fecha_vencimiento DATE NOT NULL,
    cvv_hash        VARCHAR(255),           -- hash del CVV, nunca en claro
    limite_credito  NUMERIC(14,2) DEFAULT 0,
    saldo_utilizado NUMERIC(14,2) DEFAULT 0,
    estado_id       INTEGER NOT NULL REFERENCES estados_generales(id)
                    DEFAULT (SELECT id FROM estados_generales WHERE codigo='ACTIVO'),
    pin_hash        VARCHAR(255),
    intentos_pin    INTEGER DEFAULT 0,
    bloqueada_hasta TIMESTAMPTZ,
    fecha_emision   DATE NOT NULL DEFAULT CURRENT_DATE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tarjetas_socio ON tarjetas(socio_id);
CREATE INDEX IF NOT EXISTS idx_tarjetas_numero ON tarjetas(numero_tarjeta);

-- ============================================================
-- 7. TABLA: transferencias (log de transferencias entre cuentas)
-- ============================================================
CREATE TABLE IF NOT EXISTS transferencias (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cuenta_origen_id    UUID NOT NULL,
    tipo_origen         VARCHAR(20) NOT NULL CHECK (tipo_origen IN ('AHORRO','CORRIENTE')),
    cuenta_destino_id   UUID NOT NULL,
    tipo_destino        VARCHAR(20) NOT NULL CHECK (tipo_destino IN ('AHORRO','CORRIENTE')),
    monto               NUMERIC(14,2) NOT NULL CHECK (monto > 0),
    descripcion         VARCHAR(300),
    referencia          VARCHAR(50) NOT NULL UNIQUE, -- código único de operación
    estado              VARCHAR(20) NOT NULL DEFAULT 'COMPLETADA'
                        CHECK (estado IN ('COMPLETADA','REVERTIDA','PENDIENTE')),
    registrado_por      UUID REFERENCES usuarios(id),
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transferencias_origen ON transferencias(cuenta_origen_id);
CREATE INDEX IF NOT EXISTS idx_transferencias_destino ON transferencias(cuenta_destino_id);

-- ============================================================
-- 8. TABLA: solicitudes_prestamo (flujo de aprobación)
-- ============================================================
CREATE TABLE IF NOT EXISTS solicitudes_prestamo (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    socio_id        UUID NOT NULL REFERENCES socios(id),
    monto_solicitado NUMERIC(14,2) NOT NULL CHECK (monto_solicitado > 0),
    num_cuotas      INTEGER NOT NULL CHECK (num_cuotas BETWEEN 1 AND 120),
    tasa_interes    NUMERIC(6,4) NOT NULL DEFAULT 0.02,
    proposito       VARCHAR(300),
    estado          VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
                    CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA','DESEMBOLSADA')),
    observaciones_socio TEXT,
    observaciones_admin TEXT,
    revisado_por    UUID REFERENCES usuarios(id),
    revisado_en     TIMESTAMPTZ,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_solicitudes_socio ON solicitudes_prestamo(socio_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_estado ON solicitudes_prestamo(estado);

-- ============================================================
-- 9. TABLA: notificaciones
-- ============================================================
CREATE TABLE IF NOT EXISTS notificaciones (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo        VARCHAR(30) NOT NULL
                CHECK (tipo IN ('ALERTA','INFO','EXITO','ADVERTENCIA')),
    titulo      VARCHAR(120) NOT NULL,
    mensaje     TEXT NOT NULL,
    leida       BOOLEAN NOT NULL DEFAULT FALSE,
    url_accion  VARCHAR(200),
    creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notif_usuario ON notificaciones(usuario_id, leida);
CREATE INDEX IF NOT EXISTS idx_notif_fecha ON notificaciones(creado_en DESC);

-- ============================================================
-- 10. TABLA: auditoria_acciones (log de seguridad)
-- ============================================================
CREATE TABLE IF NOT EXISTS auditoria_acciones (
    id          BIGSERIAL PRIMARY KEY,
    usuario_id  UUID REFERENCES usuarios(id),
    accion      VARCHAR(80) NOT NULL,
    entidad     VARCHAR(50),
    entidad_id  VARCHAR(100),
    detalle     JSONB,
    ip          VARCHAR(45),
    user_agent  VARCHAR(300),
    creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auditoria_usuario ON auditoria_acciones(usuario_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria_acciones(creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_entidad ON auditoria_acciones(entidad, entidad_id);

-- ============================================================
-- 11. TABLA: sesiones (historial de login)
-- ============================================================
CREATE TABLE IF NOT EXISTS sesiones (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id  UUID NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    ip          VARCHAR(45),
    user_agent  VARCHAR(300),
    exitosa     BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sesiones_usuario ON sesiones(usuario_id);

-- ============================================================
-- 12. MODIFICAR tabla socios — agregar campos faltantes
-- ============================================================
ALTER TABLE socios
    ADD COLUMN IF NOT EXISTS email           VARCHAR(120),
    ADD COLUMN IF NOT EXISTS foto_url        VARCHAR(300),
    ADD COLUMN IF NOT EXISTS ocupacion       VARCHAR(120),
    ADD COLUMN IF NOT EXISTS ingreso_mensual NUMERIC(14,2),
    ADD COLUMN IF NOT EXISTS genero          CHAR(1) CHECK (genero IN ('M','F','O')),
    ADD COLUMN IF NOT EXISTS estado_civil    VARCHAR(20)
                             CHECK (estado_civil IN ('SOLTERO','CASADO','DIVORCIADO','VIUDO','CONVIVIENTE'));

-- ============================================================
-- 13. MODIFICAR tabla usuarios — agregar campos faltantes
-- ============================================================
ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS telefono        VARCHAR(20),
    ADD COLUMN IF NOT EXISTS foto_url        VARCHAR(300),
    ADD COLUMN IF NOT EXISTS debe_cambiar_password BOOLEAN DEFAULT FALSE;

-- ============================================================
-- 14. FUNCIÓN: generar número de cuenta único
-- ============================================================
CREATE OR REPLACE FUNCTION fn_generar_numero_cuenta(prefijo TEXT)
RETURNS TEXT AS $$
DECLARE
    nuevo TEXT;
    existe BOOLEAN;
BEGIN
    LOOP
        nuevo := prefijo || LPAD(FLOOR(RANDOM() * 1000000000)::TEXT, 9, '0');
        SELECT EXISTS(
            SELECT 1 FROM cuentas_ahorro WHERE numero_cuenta = nuevo
            UNION ALL
            SELECT 1 FROM cuentas_corriente WHERE numero_cuenta = nuevo
        ) INTO existe;
        EXIT WHEN NOT existe;
    END LOOP;
    RETURN nuevo;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 15. FUNCIÓN: generar referencia de transferencia
-- ============================================================
CREATE OR REPLACE FUNCTION fn_generar_referencia()
RETURNS TEXT AS $$
BEGIN
    RETURN 'TRF' || TO_CHAR(NOW(), 'YYYYMMDD') ||
           UPPER(SUBSTRING(gen_random_uuid()::TEXT, 1, 8));
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 16. TRIGGER: actualizar saldo cuenta_ahorro en movimientos
-- ============================================================
CREATE OR REPLACE FUNCTION trg_actualizar_saldo_cuenta()
RETURNS TRIGGER AS $$
DECLARE
    v_tipo_codigo VARCHAR(20);
BEGIN
    SELECT codigo INTO v_tipo_codigo FROM tipos_movimiento WHERE id = NEW.tipo_mov_id;

    IF NEW.tipo_cuenta = 'AHORRO' THEN
        IF v_tipo_codigo IN ('DEPOSITO','INGRESO','TRANSFERENCIA') AND NEW.cuenta_destino_id IS NULL THEN
            UPDATE cuentas_ahorro SET saldo = saldo + NEW.monto,
                   actualizado_en = NOW() WHERE id = NEW.cuenta_id;
        ELSIF v_tipo_codigo IN ('RETIRO','EGRESO') OR
              (v_tipo_codigo = 'TRANSFERENCIA' AND NEW.cuenta_destino_id IS NOT NULL) THEN
            UPDATE cuentas_ahorro SET saldo = saldo - NEW.monto,
                   actualizado_en = NOW() WHERE id = NEW.cuenta_id;
        END IF;
    ELSIF NEW.tipo_cuenta = 'CORRIENTE' THEN
        IF v_tipo_codigo IN ('DEPOSITO','INGRESO','TRANSFERENCIA') AND NEW.cuenta_destino_id IS NULL THEN
            UPDATE cuentas_corriente SET saldo = saldo + NEW.monto,
                   actualizado_en = NOW() WHERE id = NEW.cuenta_id;
        ELSIF v_tipo_codigo IN ('RETIRO','EGRESO') OR
              (v_tipo_codigo = 'TRANSFERENCIA' AND NEW.cuenta_destino_id IS NOT NULL) THEN
            UPDATE cuentas_corriente SET saldo = saldo - NEW.monto,
                   actualizado_en = NOW() WHERE id = NEW.cuenta_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_mov_cuenta ON movimientos_cuenta;
CREATE TRIGGER trg_mov_cuenta
AFTER INSERT ON movimientos_cuenta
FOR EACH ROW EXECUTE FUNCTION trg_actualizar_saldo_cuenta();

-- ============================================================
-- 17. VISTAS NUEVAS
-- ============================================================

-- Vista: resumen de cuentas por socio
CREATE OR REPLACE VIEW v_cuentas_socio AS
SELECT
    s.id AS socio_id,
    s.codigo,
    s.nombres,
    s.apellidos,
    ca.id AS cuenta_ahorro_id,
    ca.numero_cuenta AS num_ahorro,
    ca.saldo AS saldo_ahorro,
    cc.id AS cuenta_corriente_id,
    cc.numero_cuenta AS num_corriente,
    cc.saldo AS saldo_corriente,
    (COALESCE(ca.saldo,0) + COALESCE(cc.saldo,0)) AS saldo_total
FROM socios s
LEFT JOIN cuentas_ahorro ca ON ca.socio_id = s.id
    AND ca.estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO')
LEFT JOIN cuentas_corriente cc ON cc.socio_id = s.id
    AND cc.estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO');

-- Vista: dashboard KPIs actualizada
CREATE OR REPLACE VIEW v_dashboard_kpis AS
SELECT
    (SELECT COUNT(*) FROM socios
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO'))
        AS total_socios_activos,
    (SELECT COUNT(*) FROM prestamos
     WHERE estado_id = (SELECT id FROM estados_prestamo WHERE codigo='ACTIVO'))
        AS prestamos_activos,
    (SELECT COALESCE(SUM(monto),0) FROM prestamos
     WHERE estado_id = (SELECT id FROM estados_prestamo WHERE codigo='ACTIVO'))
        AS monto_prestamos_activos,
    (SELECT COALESCE(SUM(monto),0) FROM aportaciones
     WHERE anio = EXTRACT(YEAR FROM CURRENT_DATE))
        AS aportaciones_anio_actual,
    (SELECT COALESCE(SUM(saldo),0) FROM ahorro_kids
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO'))
        AS total_ahorro_kids,
    (SELECT COALESCE(SUM(saldo),0) FROM cuentas_ahorro
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO'))
        AS total_cuentas_ahorro,
    (SELECT COALESCE(SUM(saldo),0) FROM cuentas_corriente
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO'))
        AS total_cuentas_corriente,
    (SELECT COUNT(*) FROM tarjetas
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO'))
        AS tarjetas_activas,
    (SELECT COUNT(*) FROM solicitudes_prestamo WHERE estado='PENDIENTE')
        AS solicitudes_pendientes,
    (SELECT COALESCE(
        (SELECT SUM(monto) FROM caja_chica cc
         JOIN tipos_movimiento tm ON tm.id=cc.tipo_id AND tm.codigo='INGRESO'
         WHERE EXTRACT(YEAR FROM cc.fecha)=EXTRACT(YEAR FROM CURRENT_DATE))
        -
        (SELECT COALESCE(SUM(monto),0) FROM caja_chica cc
         JOIN tipos_movimiento tm ON tm.id=cc.tipo_id AND tm.codigo='EGRESO'
         WHERE EXTRACT(YEAR FROM cc.fecha)=EXTRACT(YEAR FROM CURRENT_DATE))
    , 0)) AS saldo_caja_chica,
    (SELECT COUNT(*) FROM cuotas c
     JOIN estados_cuota ec ON ec.id=c.estado_id AND ec.codigo='VENCIDO')
        AS cuotas_vencidas;

-- Vista: alertas cuotas (corregida — join correcto)
CREATE OR REPLACE VIEW v_alertas_cuotas AS
SELECT
    c.id AS cuota_id,
    s.id AS socio_id,
    s.nombres,
    s.apellidos,
    s.codigo AS codigo_socio,
    s.telefono,
    c.numero_cuota,
    c.monto_total,
    c.fecha_vencimiento,
    ec.codigo AS estado_cuota,
    GREATEST(0, (CURRENT_DATE - c.fecha_vencimiento)) AS dias_mora,
    p.id AS prestamo_id,
    p.monto AS monto_prestamo
FROM cuotas c
JOIN prestamos p ON p.id = c.prestamo_id
JOIN socios s ON s.id = p.socio_id
JOIN estados_cuota ec ON ec.id = c.estado_id
WHERE ec.codigo IN ('PENDIENTE','VENCIDO')
ORDER BY dias_mora DESC, c.fecha_vencimiento ASC;

-- Vista: extracto de cuenta (últimos movimientos)
CREATE OR REPLACE VIEW v_extracto_cuenta AS
SELECT
    mc.id,
    mc.cuenta_id,
    mc.tipo_cuenta,
    tm.codigo AS tipo_movimiento,
    tm.nombre AS tipo_movimiento_nombre,
    mc.monto,
    mc.saldo_anterior,
    mc.saldo_posterior,
    mc.descripcion,
    mc.referencia,
    mc.canal,
    mc.creado_en,
    u.nombre || ' ' || u.apellido AS registrado_por_nombre
FROM movimientos_cuenta mc
JOIN tipos_movimiento tm ON tm.id = mc.tipo_mov_id
LEFT JOIN usuarios u ON u.id = mc.registrado_por;

-- ============================================================
-- 18. CATEGORÍAS DE CAJA CHICA — datos iniciales si no existen
-- ============================================================
INSERT INTO categorias_caja (nombre, aplica) VALUES
    ('Cuotas de socios',        'INGRESO'),
    ('Intereses de préstamos',  'INGRESO'),
    ('Multas y penalidades',    'INGRESO'),
    ('Donaciones recibidas',    'INGRESO'),
    ('Otros ingresos',          'INGRESO'),
    ('Útiles de oficina',       'EGRESO'),
    ('Servicios básicos',       'EGRESO'),
    ('Mantenimiento',           'EGRESO'),
    ('Eventos institucionales', 'EGRESO'),
    ('Gastos administrativos',  'EGRESO'),
    ('Otros egresos',           'EGRESO')
ON CONFLICT DO NOTHING;

-- ============================================================
-- FIN DEL SCRIPT
-- ============================================================
