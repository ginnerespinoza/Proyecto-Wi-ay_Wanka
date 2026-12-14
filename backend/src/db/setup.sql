-- Missing view and function definitions for Wiñay Wanka backend

-- Function to mark overdue cuotas
CREATE OR REPLACE FUNCTION fn_marcar_cuotas_vencidas()
RETURNS VOID AS $$
BEGIN
  UPDATE cuotas SET estado_id = (SELECT id FROM estados_cuota WHERE codigo='VENCIDO')
  WHERE fecha_vencimiento < CURRENT_DATE AND estado_id = (SELECT id FROM estados_cuota WHERE codigo='PENDIENTE');
END;
$$ LANGUAGE plpgsql;

-- Detect second Sunday of the month (used by prestamos/aportaciones)
CREATE OR REPLACE FUNCTION fn_es_segundo_domingo(fecha DATE)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXTRACT(DOW FROM fecha) = 0 AND EXTRACT(DAY FROM fecha) BETWEEN 8 AND 14;
END;
$$ LANGUAGE plpgsql;

-- Dashboard KPI view
CREATE OR REPLACE VIEW v_dashboard_kpis AS
SELECT
  (SELECT COUNT(*) FROM socios WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO')) AS total_socios_activos,
  (SELECT SUM(monto) FROM prestamos WHERE estado_id = (SELECT id FROM estados_prestamo WHERE codigo='ACTIVO')) AS monto_prestamos_activos,
  (SELECT SUM(monto) FROM aportaciones WHERE anio = EXTRACT(YEAR FROM CURRENT_DATE)) AS aportaciones_anio_actual,
  (SELECT SUM(saldo) FROM ahorro_kids WHERE estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO')) AS ahorro_kids_activo,
  (SELECT SUM(monto) FROM caja_chica WHERE EXTRACT(YEAR FROM fecha) = EXTRACT(YEAR FROM CURRENT_DATE)) AS total_ingresos,
  (SELECT SUM(monto) FROM caja_chica WHERE EXTRACT(YEAR FROM fecha) = EXTRACT(YEAR FROM CURRENT_DATE) AND tipo_id = (SELECT id FROM tipos_movimiento WHERE codigo='EGRESO')) AS total_egresos,
  (SELECT SUM(monto) FROM caja_chica WHERE EXTRACT(YEAR FROM fecha) = EXTRACT(YEAR FROM CURRENT_DATE) AND tipo_id = (SELECT id FROM tipos_movimiento WHERE codigo='INGRESO')) -
    (SELECT SUM(monto) FROM caja_chica WHERE EXTRACT(YEAR FROM fecha) = EXTRACT(YEAR FROM CURRENT_DATE) AND tipo_id = (SELECT id FROM tipos_movimiento WHERE codigo='EGRESO')) AS saldo_actual;

-- Alertas de cuotas view (pending and overdue)
CREATE OR REPLACE VIEW v_alertas_cuotas AS
SELECT c.id AS cuota_id,
       s.id AS socio_id,
       s.nombres,
       s.apellidos,
       s.codigo AS codigo_socio,
       c.numero_cuota,
       c.monto_total,
       c.fecha_vencimiento,
       ec.codigo AS estado_cuota,
       (CURRENT_DATE - c.fecha_vencimiento) AS dias_mora
FROM cuotas c
JOIN socios s ON s.id = c.prestamo_id
JOIN estados_cuota ec ON ec.id = c.estado_id
WHERE ec.codigo IN ('PENDIENTE','VENCIDO');

-- Saldo caja chica view
CREATE OR REPLACE VIEW v_saldo_caja_chica AS
SELECT
  SUM(CASE WHEN tm.codigo='INGRESO' THEN cc.monto ELSE 0 END) AS total_ingresos,
  SUM(CASE WHEN tm.codigo='EGRESO' THEN cc.monto ELSE 0 END) AS total_egresos,
  SUM(CASE WHEN tm.codigo='INGRESO' THEN cc.monto ELSE -cc.monto END) AS saldo_actual
FROM caja_chica cc
JOIN tipos_movimiento tm ON tm.id = cc.tipo_id;

-- Resumen financiero por socio view
CREATE OR REPLACE VIEW v_estado_financiero_socio AS
SELECT s.id AS socio_id,
       s.codigo,
       s.nombres,
       s.apellidos,
       (SELECT COUNT(*) FROM prestamos p WHERE p.socio_id = s.id AND p.estado_id = (SELECT id FROM estados_prestamo WHERE codigo='ACTIVO')) AS prestamos_activos,
       (SELECT SUM(monto) FROM prestamos p WHERE p.socio_id = s.id AND p.estado_id = (SELECT id FROM estados_prestamo WHERE codigo='ACTIVO')) AS total_prestamos_activos,
       (SELECT SUM(saldo) FROM ahorro_kids ak WHERE ak.socio_id = s.id AND ak.estado_id = (SELECT id FROM estados_generales WHERE codigo='ACTIVO')) AS ahorro_kids_saldo
FROM socios s;

-- Aportaciones anuales view
CREATE OR REPLACE VIEW v_aportaciones_anuales AS
SELECT s.id AS socio_id,
       s.nombres,
       s.apellidos,
       s.codigo,
       a.anio,
       SUM(a.monto) AS total_aportado,
       COUNT(*) AS meses_pagados,
       jsonb_object_agg(a.mes, jsonb_build_object('monto', a.monto, 'es_segundo_domingo', a.es_segundo_domingo)) AS meses
FROM aportaciones a
JOIN socios s ON s.id = a.socio_id
GROUP BY s.id, s.nombres, s.apellidos, s.codigo, a.anio;

-- Tabla de amortizacion view
CREATE OR REPLACE VIEW v_tabla_amortizacion AS
SELECT p.id AS prestamo_id,
       c.numero_cuota,
       c.monto_capital,
       c.monto_interes,
       c.monto_total,
       c.fecha_vencimiento,
       COALESCE(SUM(pc.monto_pagado),0) AS total_pagado,
       (c.monto_total - COALESCE(SUM(pc.monto_pagado),0)) AS saldo_pendiente,
       ec.codigo AS estado_cuota
FROM prestamos p
JOIN cuotas c ON c.prestamo_id = p.id
LEFT JOIN pagos_cuota pc ON pc.cuota_id = c.id
JOIN estados_cuota ec ON ec.id = c.estado_id
GROUP BY p.id, c.id, ec.codigo;

-- Ensure triggers for saldo updates on ahorro_kids deposits are in place
CREATE OR REPLACE FUNCTION trg_ahorro_kids_actualiza_saldo()
RETURNS TRIGGER AS $$
BEGIN
   IF NEW.tipo_id = (SELECT id FROM tipos_movimiento WHERE codigo='DEPOSITO') THEN
      UPDATE ahorro_kids SET saldo = saldo + NEW.monto WHERE id = NEW.ahorro_id;
   END IF;
   RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ahorro_kids_deposito ON movimientos_ahorro;
CREATE TRIGGER trg_ahorro_kids_deposito
AFTER INSERT ON movimientos_ahorro
FOR EACH ROW
EXECUTE FUNCTION trg_ahorro_kids_actualiza_saldo();

