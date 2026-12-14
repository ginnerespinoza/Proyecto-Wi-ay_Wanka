-- ============================================================
-- WIÑAY WANKA — Fix fn_generar_cuotas trigger function
-- 
-- The original trigger function had these bugs:
--   1. v_prestamo_id declared as INT but NEW.id is UUID
--   2. INSERT used wrong column names (monto_cuota -> monto_total,
--      estado -> estado_id)
--   3. Missing NOT NULL columns: monto_capital, monto_interes
--   4. Hardcoded 5% rate instead of using the loan's tasa_interes
-- ============================================================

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

        -- Ajuste para la última cuota: que el capital restante sea exacto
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
