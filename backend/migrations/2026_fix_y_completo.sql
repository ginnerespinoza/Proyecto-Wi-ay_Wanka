-- ============================================================
-- WIÑAY WANKA — MIGRACIÓN CORREGIDA v3
-- Ejecutar completo en pgAdmin
-- ============================================================

-- ============================================================
-- 1. TIPOS DE MOVIMIENTO
-- ============================================================
INSERT INTO tipos_movimiento (codigo, nombre)
  VALUES ('RETIRO', 'Retiro') ON CONFLICT (codigo) DO NOTHING;

INSERT INTO tipos_movimiento (codigo, nombre)
  VALUES ('TRANSFERENCIA', 'Transferencia') ON CONFLICT (codigo) DO NOTHING;

-- ============================================================
-- 2. ESTADOS GENERALES
-- ============================================================
INSERT INTO estados_generales (codigo, nombre)
  VALUES ('BLOQUEADA', 'Bloqueada') ON CONFLICT (codigo) DO NOTHING;

INSERT INTO estados_generales (codigo, nombre)
  VALUES ('CANCELADA', 'Cancelada') ON CONFLICT (codigo) DO NOTHING;

INSERT INTO estados_generales (codigo, nombre)
  VALUES ('PENDIENTE', 'Pendiente') ON CONFLICT (codigo) DO NOTHING;

-- ============================================================
-- Helper: obtener el id del estado ACTIVO una sola vez
-- Lo usaremos en los INSERTs, no en DEFAULT
-- ============================================================

-- ============================================================
-- 3. RECONSTRUIR cuentas_ahorro
-- ============================================================
DROP INDEX IF EXISTS idx_cuentas_ahorro_socio_id;
DROP TABLE IF EXISTS cuentas_ahorro CASCADE;

CREATE TABLE cuentas_ahorro (
    id             UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    socio_id       UUID         NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
    numero_cuenta  VARCHAR(20)  NOT NULL UNIQUE,
    tipo           VARCHAR(20)  NOT NULL DEFAULT 'AHORRO'
                   CHECK (tipo IN ('AHORRO','PLAZO_FIJO')),
    saldo          NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (saldo >= 0),
    tasa_interes   NUMERIC(6,4)  NOT NULL DEFAULT 0.0025,
    estado_id      INTEGER       NOT NULL REFERENCES estados_generales(id),
    fecha_apertura DATE          NOT NULL DEFAULT CURRENT_DATE,
    fecha_cierre   DATE,
    observaciones  TEXT,
    creado_en      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    actualizado_en TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cuentas_ahorro_socio  ON cuentas_ahorro(socio_id);
CREATE INDEX idx_cuentas_ahorro_numero ON cuentas_ahorro(numero_cuenta);

-- ============================================================
-- 4. RECONSTRUIR cuentas_corriente
-- ============================================================
DROP INDEX IF EXISTS idx_cuenta_corriente_socio_id;
DROP TABLE IF EXISTS cuenta_corriente  CASCADE;
DROP TABLE IF EXISTS cuentas_corriente CASCADE;

CREATE TABLE cuentas_corriente (
    id               UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    socio_id         UUID         NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
    numero_cuenta    VARCHAR(20)  NOT NULL UNIQUE,
    saldo            NUMERIC(14,2) NOT NULL DEFAULT 0,
    limite_sobregiro NUMERIC(14,2) NOT NULL DEFAULT 0,
    estado_id        INTEGER       NOT NULL REFERENCES estados_generales(id),
    fecha_apertura   DATE          NOT NULL DEFAULT CURRENT_DATE,
    fecha_cierre     DATE,
    observaciones    TEXT,
    creado_en        TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    actualizado_en   TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cuentas_corriente_socio  ON cuentas_corriente(socio_id);
CREATE INDEX idx_cuentas_corriente_numero ON cuentas_corriente(numero_cuenta);

-- ============================================================
-- 5. movimientos_cuenta
-- ============================================================
CREATE TABLE IF NOT EXISTS movimientos_cuenta (
    id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    cuenta_id           UUID         NOT NULL,
    tipo_cuenta         VARCHAR(20)  NOT NULL CHECK (tipo_cuenta IN ('AHORRO','CORRIENTE')),
    tipo_mov_id         INTEGER      NOT NULL REFERENCES tipos_movimiento(id),
    monto               NUMERIC(14,2) NOT NULL CHECK (monto > 0),
    saldo_anterior      NUMERIC(14,2) NOT NULL,
    saldo_posterior     NUMERIC(14,2) NOT NULL,
    descripcion         VARCHAR(300)  NOT NULL,
    referencia          VARCHAR(100),
    cuenta_destino_id   UUID,
    tipo_cuenta_destino VARCHAR(20),
    canal               VARCHAR(30)  DEFAULT 'OFICINA'
                        CHECK (canal IN ('OFICINA','PORTAL_WEB','APP_MOVIL','CAJERO')),
    registrado_por      UUID REFERENCES usuarios(id),
    creado_en           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mov_cuenta_id    ON movimientos_cuenta(cuenta_id);
CREATE INDEX IF NOT EXISTS idx_mov_cuenta_fecha ON movimientos_cuenta(creado_en DESC);

-- ============================================================
-- 6. tarjetas
-- ============================================================
CREATE TABLE IF NOT EXISTS tarjetas (
    id                 UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    socio_id           UUID         NOT NULL REFERENCES socios(id) ON DELETE RESTRICT,
    cuenta_id          UUID,
    tipo_cuenta        VARCHAR(20)  CHECK (tipo_cuenta IN ('AHORRO','CORRIENTE')),
    tipo_tarjeta       VARCHAR(20)  NOT NULL CHECK (tipo_tarjeta IN ('DEBITO','CREDITO')),
    numero_tarjeta     VARCHAR(19)  NOT NULL UNIQUE,
    numero_enmascarado VARCHAR(19)  NOT NULL,
    titular            VARCHAR(120) NOT NULL,
    fecha_vencimiento  DATE         NOT NULL,
    cvv_hash           VARCHAR(255),
    limite_credito     NUMERIC(14,2) DEFAULT 0,
    saldo_utilizado    NUMERIC(14,2) DEFAULT 0,
    estado_id          INTEGER       NOT NULL REFERENCES estados_generales(id),
    pin_hash           VARCHAR(255),
    intentos_pin       INTEGER      DEFAULT 0,
    bloqueada_hasta    TIMESTAMPTZ,
    fecha_emision      DATE         NOT NULL DEFAULT CURRENT_DATE,
    creado_en          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    actualizado_en     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tarjetas_socio  ON tarjetas(socio_id);
CREATE INDEX IF NOT EXISTS idx_tarjetas_numero ON tarjetas(numero_tarjeta);

-- ============================================================
-- 7. transferencias
-- ============================================================
CREATE TABLE IF NOT EXISTS transferencias (
    id                UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    cuenta_origen_id  UUID         NOT NULL,
    tipo_origen       VARCHAR(20)  NOT NULL CHECK (tipo_origen IN ('AHORRO','CORRIENTE')),
    cuenta_destino_id UUID         NOT NULL,
    tipo_destino      VARCHAR(20)  NOT NULL CHECK (tipo_destino IN ('AHORRO','CORRIENTE')),
    monto             NUMERIC(14,2) NOT NULL CHECK (monto > 0),
    descripcion       VARCHAR(300),
    referencia        VARCHAR(50)  NOT NULL UNIQUE,
    estado            VARCHAR(20)  NOT NULL DEFAULT 'COMPLETADA'
                      CHECK (estado IN ('COMPLETADA','REVERTIDA','PENDIENTE')),
    registrado_por    UUID REFERENCES usuarios(id),
    creado_en         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transferencias_origen  ON transferencias(cuenta_origen_id);
CREATE INDEX IF NOT EXISTS idx_transferencias_destino ON transferencias(cuenta_destino_id);

-- ============================================================
-- 8. solicitudes_prestamo
-- ============================================================
CREATE TABLE IF NOT EXISTS solicitudes_prestamo (
    id                  UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    socio_id            UUID         NOT NULL REFERENCES socios(id),
    monto_solicitado    NUMERIC(14,2) NOT NULL CHECK (monto_solicitado > 0),
    num_cuotas          INTEGER      NOT NULL CHECK (num_cuotas BETWEEN 1 AND 120),
    tasa_interes        NUMERIC(6,4)  NOT NULL DEFAULT 0.02,
    proposito           VARCHAR(300),
    estado              VARCHAR(20)  NOT NULL DEFAULT 'PENDIENTE'
                        CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA','DESEMBOLSADA')),
    observaciones_socio TEXT,
    observaciones_admin TEXT,
    revisado_por        UUID REFERENCES usuarios(id),
    revisado_en         TIMESTAMPTZ,
    creado_en           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_solicitudes_socio  ON solicitudes_prestamo(socio_id);
CREATE INDEX IF NOT EXISTS idx_solicitudes_estado ON solicitudes_prestamo(estado);

-- ============================================================
-- 9. notificaciones
-- ============================================================
CREATE TABLE IF NOT EXISTS notificaciones (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    tipo       VARCHAR(30) NOT NULL
               CHECK (tipo IN ('ALERTA','INFO','EXITO','ADVERTENCIA')),
    titulo     VARCHAR(120) NOT NULL,
    mensaje    TEXT         NOT NULL,
    leida      BOOLEAN      NOT NULL DEFAULT FALSE,
    url_accion VARCHAR(200),
    creado_en  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_usuario ON notificaciones(usuario_id, leida);
CREATE INDEX IF NOT EXISTS idx_notif_fecha   ON notificaciones(creado_en DESC);

-- ============================================================
-- 10. auditoria_acciones
-- ============================================================
CREATE TABLE IF NOT EXISTS auditoria_acciones (
    id         BIGSERIAL    PRIMARY KEY,
    usuario_id UUID         REFERENCES usuarios(id),
    accion     VARCHAR(80)  NOT NULL,
    entidad    VARCHAR(50),
    entidad_id VARCHAR(100),
    detalle    JSONB,
    ip         VARCHAR(45),
    user_agent VARCHAR(300),
    creado_en  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_usuario ON auditoria_acciones(usuario_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha   ON auditoria_acciones(creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_entidad ON auditoria_acciones(entidad, entidad_id);

-- ============================================================
-- 11. sesiones
-- ============================================================
CREATE TABLE IF NOT EXISTS sesiones (
    id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    ip         VARCHAR(45),
    user_agent VARCHAR(300),
    exitosa    BOOLEAN     NOT NULL DEFAULT TRUE,
    creado_en  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sesiones_usuario ON sesiones(usuario_id);

-- ============================================================
-- 12. Columnas nuevas en socios
-- ============================================================
ALTER TABLE socios
    ADD COLUMN IF NOT EXISTS email           VARCHAR(120),
    ADD COLUMN IF NOT EXISTS foto_url        VARCHAR(300),
    ADD COLUMN IF NOT EXISTS ocupacion       VARCHAR(120),
    ADD COLUMN IF NOT EXISTS ingreso_mensual NUMERIC(14,2),
    ADD COLUMN IF NOT EXISTS genero          CHAR(1),
    ADD COLUMN IF NOT EXISTS estado_civil    VARCHAR(20);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'socios_genero_check'
    ) THEN
        ALTER TABLE socios ADD CONSTRAINT socios_genero_check
            CHECK (genero IN ('M','F','O'));
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'socios_estado_civil_check'
    ) THEN
        ALTER TABLE socios ADD CONSTRAINT socios_estado_civil_check
            CHECK (estado_civil IN ('SOLTERO','CASADO','DIVORCIADO','VIUDO','CONVIVIENTE'));
    END IF;
END $$;

-- ============================================================
-- 13. Columnas nuevas en usuarios
-- ============================================================
ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS telefono              VARCHAR(20),
    ADD COLUMN IF NOT EXISTS foto_url              VARCHAR(300),
    ADD COLUMN IF NOT EXISTS debe_cambiar_password BOOLEAN DEFAULT FALSE;

-- ============================================================
-- 14. FUNCIÓN: generar número de cuenta único
-- ============================================================
CREATE OR REPLACE FUNCTION fn_generar_numero_cuenta(prefijo TEXT)
RETURNS TEXT AS $$
DECLARE
    nuevo  TEXT;
    existe BOOLEAN;
BEGIN
    LOOP
        nuevo := prefijo || LPAD(FLOOR(RANDOM() * 1000000000)::TEXT, 9, '0');
        SELECT EXISTS (
            SELECT 1 FROM cuentas_ahorro    WHERE numero_cuenta = nuevo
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
-- 16. TRIGGER: actualizar saldo en movimientos_cuenta
-- ============================================================
CREATE OR REPLACE FUNCTION trg_actualizar_saldo_cuenta()
RETURNS TRIGGER AS $$
DECLARE
    v_tipo_codigo VARCHAR(20);
BEGIN
    SELECT codigo INTO v_tipo_codigo
    FROM tipos_movimiento WHERE id = NEW.tipo_mov_id;

    IF NEW.tipo_cuenta = 'AHORRO' THEN
        IF v_tipo_codigo IN ('DEPOSITO','INGRESO')
           OR (v_tipo_codigo = 'TRANSFERENCIA' AND NEW.cuenta_destino_id IS NULL) THEN
            UPDATE cuentas_ahorro
            SET saldo = saldo + NEW.monto, actualizado_en = NOW()
            WHERE id = NEW.cuenta_id;
        ELSIF v_tipo_codigo IN ('RETIRO','EGRESO')
           OR (v_tipo_codigo = 'TRANSFERENCIA' AND NEW.cuenta_destino_id IS NOT NULL) THEN
            UPDATE cuentas_ahorro
            SET saldo = saldo - NEW.monto, actualizado_en = NOW()
            WHERE id = NEW.cuenta_id;
        END IF;
    ELSIF NEW.tipo_cuenta = 'CORRIENTE' THEN
        IF v_tipo_codigo IN ('DEPOSITO','INGRESO')
           OR (v_tipo_codigo = 'TRANSFERENCIA' AND NEW.cuenta_destino_id IS NULL) THEN
            UPDATE cuentas_corriente
            SET saldo = saldo + NEW.monto, actualizado_en = NOW()
            WHERE id = NEW.cuenta_id;
        ELSIF v_tipo_codigo IN ('RETIRO','EGRESO')
           OR (v_tipo_codigo = 'TRANSFERENCIA' AND NEW.cuenta_destino_id IS NOT NULL) THEN
            UPDATE cuentas_corriente
            SET saldo = saldo - NEW.monto, actualizado_en = NOW()
            WHERE id = NEW.cuenta_id;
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
-- 17. VISTAS
-- ============================================================

CREATE OR REPLACE VIEW v_cuentas_socio AS
SELECT
    s.id        AS socio_id,
    s.codigo,
    s.nombres,
    s.apellidos,
    ca.id            AS cuenta_ahorro_id,
    ca.numero_cuenta AS num_ahorro,
    ca.saldo         AS saldo_ahorro,
    cc.id            AS cuenta_corriente_id,
    cc.numero_cuenta AS num_corriente,
    cc.saldo         AS saldo_corriente,
    (COALESCE(ca.saldo, 0) + COALESCE(cc.saldo, 0)) AS saldo_total
FROM socios s
LEFT JOIN cuentas_ahorro ca
    ON ca.socio_id = s.id
    AND ca.estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO')
LEFT JOIN cuentas_corriente cc
    ON cc.socio_id = s.id
    AND cc.estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO');

DROP VIEW IF EXISTS v_dashboard_kpis;
CREATE VIEW v_dashboard_kpis AS
SELECT
    (SELECT COUNT(*) FROM socios
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO'))
        AS total_socios_activos,
    (SELECT COUNT(*) FROM prestamos
     WHERE estado_id = (SELECT id FROM estados_prestamo WHERE codigo = 'ACTIVO'))
        AS prestamos_activos,
    (SELECT COALESCE(SUM(monto), 0) FROM prestamos
     WHERE estado_id = (SELECT id FROM estados_prestamo WHERE codigo = 'ACTIVO'))
        AS monto_prestamos_activos,
    (SELECT COALESCE(SUM(monto), 0) FROM aportaciones
     WHERE anio = EXTRACT(YEAR FROM CURRENT_DATE))
        AS aportaciones_anio_actual,
    (SELECT COALESCE(SUM(saldo), 0) FROM ahorro_kids
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO'))
        AS total_ahorro_kids,
    (SELECT COALESCE(SUM(saldo), 0) FROM cuentas_ahorro
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO'))
        AS total_cuentas_ahorro,
    (SELECT COALESCE(SUM(saldo), 0) FROM cuentas_corriente
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO'))
        AS total_cuentas_corriente,
    (SELECT COUNT(*) FROM tarjetas
     WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO'))
        AS tarjetas_activas,
    (SELECT COUNT(*) FROM solicitudes_prestamo WHERE estado = 'PENDIENTE')
        AS solicitudes_pendientes,
    (
        COALESCE((SELECT SUM(cc2.monto) FROM caja_chica cc2
                  JOIN tipos_movimiento tm2 ON tm2.id = cc2.tipo_id AND tm2.codigo = 'INGRESO'
                  WHERE EXTRACT(YEAR FROM cc2.fecha) = EXTRACT(YEAR FROM CURRENT_DATE)), 0)
        -
        COALESCE((SELECT SUM(cc3.monto) FROM caja_chica cc3
                  JOIN tipos_movimiento tm3 ON tm3.id = cc3.tipo_id AND tm3.codigo = 'EGRESO'
                  WHERE EXTRACT(YEAR FROM cc3.fecha) = EXTRACT(YEAR FROM CURRENT_DATE)), 0)
    ) AS saldo_caja_chica,
    (SELECT COUNT(*) FROM cuotas c
     JOIN estados_cuota ec ON ec.id = c.estado_id AND ec.codigo = 'VENCIDO')
        AS cuotas_vencidas;

DROP VIEW IF EXISTS v_alertas_cuotas;
CREATE VIEW v_alertas_cuotas AS
SELECT
    c.id          AS cuota_id,
    s.id          AS socio_id,
    s.nombres,
    s.apellidos,
    s.codigo      AS codigo_socio,
    s.telefono,
    c.numero_cuota,
    c.monto_total,
    c.fecha_vencimiento,
    ec.codigo     AS estado_cuota,
    GREATEST(0, (CURRENT_DATE - c.fecha_vencimiento)) AS dias_mora,
    p.id          AS prestamo_id,
    p.monto       AS monto_prestamo
FROM cuotas c
JOIN prestamos p      ON p.id  = c.prestamo_id
JOIN socios s         ON s.id  = p.socio_id
JOIN estados_cuota ec ON ec.id = c.estado_id
WHERE ec.codigo IN ('PENDIENTE','VENCIDO')
ORDER BY dias_mora DESC, c.fecha_vencimiento ASC;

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
LEFT JOIN usuarios u     ON u.id  = mc.registrado_por;

DROP VIEW IF EXISTS v_tabla_amortizacion;
CREATE VIEW v_tabla_amortizacion AS
SELECT
    p.id AS prestamo_id,
    c.numero_cuota,
    c.monto_capital,
    c.monto_interes,
    c.monto_total,
    c.fecha_vencimiento,
    COALESCE(SUM(pc.monto_pagado), 0) AS total_pagado,
    (c.monto_total - COALESCE(SUM(pc.monto_pagado), 0)) AS saldo_pendiente,
    ec.codigo AS estado_cuota
FROM prestamos p
JOIN cuotas c            ON c.prestamo_id = p.id
LEFT JOIN pagos_cuota pc ON pc.cuota_id   = c.id
JOIN estados_cuota ec    ON ec.id         = c.estado_id
GROUP BY p.id, c.id, ec.codigo;

DROP VIEW IF EXISTS v_aportaciones_anuales;
CREATE VIEW v_aportaciones_anuales AS
SELECT
    s.id AS socio_id,
    s.nombres,
    s.apellidos,
    s.codigo,
    a.anio,
    SUM(a.monto) AS total_aportado,
    COUNT(*)     AS meses_pagados,
    jsonb_object_agg(
        a.mes,
        jsonb_build_object('monto', a.monto, 'es_segundo_domingo', a.es_segundo_domingo)
    ) AS meses
FROM aportaciones a
JOIN socios s ON s.id = a.socio_id
GROUP BY s.id, s.nombres, s.apellidos, s.codigo, a.anio;

DROP VIEW IF EXISTS v_estado_financiero_socio;
CREATE VIEW v_estado_financiero_socio AS
SELECT
    s.id AS socio_id,
    s.codigo,
    s.nombres,
    s.apellidos,
    (SELECT COUNT(*) FROM prestamos p
     WHERE p.socio_id = s.id
       AND p.estado_id = (SELECT id FROM estados_prestamo WHERE codigo = 'ACTIVO'))
        AS prestamos_activos,
    (SELECT COALESCE(SUM(monto), 0) FROM prestamos p
     WHERE p.socio_id = s.id
       AND p.estado_id = (SELECT id FROM estados_prestamo WHERE codigo = 'ACTIVO'))
        AS total_prestamos_activos,
    (SELECT COALESCE(SUM(saldo), 0) FROM ahorro_kids ak
     WHERE ak.socio_id = s.id
       AND ak.estado_id = (SELECT id FROM estados_generales WHERE codigo = 'ACTIVO'))
        AS ahorro_kids_saldo
FROM socios s;

DROP VIEW IF EXISTS v_saldo_caja_chica;
CREATE VIEW v_saldo_caja_chica AS
SELECT
    SUM(CASE WHEN tm.codigo = 'INGRESO' THEN cc.monto ELSE 0 END)         AS total_ingresos,
    SUM(CASE WHEN tm.codigo = 'EGRESO'  THEN cc.monto ELSE 0 END)         AS total_egresos,
    SUM(CASE WHEN tm.codigo = 'INGRESO' THEN cc.monto ELSE -cc.monto END) AS saldo_actual
FROM caja_chica cc
JOIN tipos_movimiento tm ON tm.id = cc.tipo_id;

-- ============================================================
-- 18. FUNCIÓN: marcar cuotas vencidas
-- ============================================================
CREATE OR REPLACE FUNCTION fn_marcar_cuotas_vencidas()
RETURNS VOID AS $$
BEGIN
    UPDATE cuotas
    SET estado_id = (SELECT id FROM estados_cuota WHERE codigo = 'VENCIDO')
    WHERE fecha_vencimiento < CURRENT_DATE
      AND estado_id = (SELECT id FROM estados_cuota WHERE codigo = 'PENDIENTE');
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 19. CATEGORÍAS DE CAJA CHICA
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
