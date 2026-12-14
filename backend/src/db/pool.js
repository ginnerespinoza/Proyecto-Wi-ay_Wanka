const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

pool.on('error', (err) => {
  console.error('Error en el pool de conexiones:', err);
});

// ── Auto‑fix: broken fn_generar_cuotas trigger function ────
// The original had INT for UUID, wrong column names, and
// missing mandatory columns.  Replace it on every start so the
// fix is effective even if the SQL migration hasn't been run.
const FIX_TRIGGER = `
DROP TRIGGER IF EXISTS trg_generar_cuotas ON prestamos;

CREATE OR REPLACE FUNCTION fn_generar_cuotas()
RETURNS TRIGGER AS $$
DECLARE
    v_prestamo_id UUID;
    v_saldo       NUMERIC;
    v_tasa        NUMERIC;
    v_cuota_total NUMERIC;
    v_interes     NUMERIC;
    v_capital     NUMERIC;
    v_fecha       DATE := CURRENT_DATE;
    i             INT;
BEGIN
    v_prestamo_id := NEW.id;
    v_saldo       := NEW.monto;
    v_tasa        := NEW.tasa_interes;
    v_cuota_total := NEW.monto_cuota;

    FOR i IN 1..NEW.num_cuotas LOOP
        v_interes := ROUND(v_saldo * v_tasa, 2);
        v_capital := ROUND(v_cuota_total - v_interes, 2);

        IF i = NEW.num_cuotas THEN
            v_capital := v_saldo;
            v_cuota_total := v_capital + v_interes;
        END IF;

        INSERT INTO cuotas
            (prestamo_id, numero_cuota, monto_capital, monto_interes,
             monto_total, fecha_vencimiento, estado_id)
        VALUES (
            v_prestamo_id,
            i,
            v_capital,
            v_interes,
            v_capital + v_interes,
            (v_fecha + (i * INTERVAL '1 month'))::DATE,
            (SELECT id FROM estados_cuota WHERE codigo = 'PENDIENTE')
        );

        v_saldo := v_saldo - v_capital;
    END LOOP;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_generar_cuotas
    AFTER INSERT ON prestamos
    FOR EACH ROW
    EXECUTE FUNCTION fn_generar_cuotas();
`;

// ── Auto‑fix: missing fn_es_segundo_domingo used by
// prestamosController and aportacionesController ───────────
const FIX_SEGUNDO_DOMINGO = `
CREATE OR REPLACE FUNCTION fn_es_segundo_domingo(fecha DATE)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXTRACT(DOW FROM fecha) = 0 AND EXTRACT(DAY FROM fecha) BETWEEN 8 AND 14;
END;
$$ LANGUAGE plpgsql;
`;

;(async () => {
  try {
    await pool.query('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS baja_observaciones TEXT')
    await pool.query('ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS baja_en TIMESTAMPTZ')
    await pool.query(FIX_TRIGGER)
    await pool.query(FIX_SEGUNDO_DOMINGO)
  } catch (_) {}
})()

module.exports = pool;
