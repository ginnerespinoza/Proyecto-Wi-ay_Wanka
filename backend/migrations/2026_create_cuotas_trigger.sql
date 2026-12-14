/* migrations/2026_create_cuotas_trigger.sql */
-- Function to generate payment installments (cuotas) for a loan
CREATE OR REPLACE FUNCTION fn_generar_cuotas()
RETURNS TRIGGER AS $$
DECLARE
    v_prestamo_id INT;
    v_monto NUMERIC;
    v_plazo INT;
    v_tasa NUMERIC := 0.05; -- Example fixed interest rate (5%)
    v_cuota NUMERIC;
    v_fecha DATE := CURRENT_DATE;
    i INT;
BEGIN
    v_prestamo_id := NEW.id;
    v_monto := NEW.monto;
    v_plazo := NEW.num_cuotas; -- number of installments
    -- Simple amortization formula (interest included)
    IF v_plazo > 0 THEN
        v_cuota := (v_monto * (1 + v_tasa)) / v_plazo;
        FOR i IN 1..v_plazo LOOP
            INSERT INTO cuotas (prestamo_id, numero_cuota, monto_cuota, fecha_vencimiento, estado)
            VALUES (v_prestamo_id, i, ROUND(v_cuota, 2), (v_fecha + (i * INTERVAL '1 month'))::DATE, 'pendiente');
        END LOOP;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger that calls the function after a loan is inserted
CREATE TRIGGER trg_generar_cuotas
AFTER INSERT ON prestamos
FOR EACH ROW EXECUTE FUNCTION fn_generar_cuotas();
