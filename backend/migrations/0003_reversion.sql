-- V3: actualizar el saldo con el signo del asiento, también en las reversiones.
-- No reproducir asientos históricos. Ejecutar dentro de una transacción.
CREATE OR REPLACE FUNCTION public.trg_actualizar_saldo_cuenta()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    codigo_movimiento text;
    variacion numeric;
BEGIN
    SELECT codigo INTO STRICT codigo_movimiento
      FROM public.tipos_movimiento WHERE id = NEW.tipo_mov_id;

    CASE
      WHEN codigo_movimiento IN ('DEPOSITO', 'INGRESO') THEN variacion := NEW.monto;
      WHEN codigo_movimiento IN ('RETIRO', 'EGRESO') THEN variacion := -NEW.monto;
      WHEN codigo_movimiento IN ('TRANSFERENCIA', 'REVERSION') THEN
        variacion := CASE WHEN NEW.cuenta_destino_id IS NULL THEN NEW.monto ELSE -NEW.monto END;
      ELSE RETURN NEW;
    END CASE;

    IF codigo_movimiento = 'REVERSION' AND NEW.saldo_posterior <> NEW.saldo_anterior + variacion THEN
        RAISE EXCEPTION 'El asiento de reversión no concilia con su saldo posterior';
    END IF;

    IF NEW.tipo_cuenta = 'AHORRO' THEN
        UPDATE public.cuentas_ahorro SET saldo = saldo + variacion, actualizado_en = now()
         WHERE id = NEW.cuenta_id AND (codigo_movimiento <> 'REVERSION' OR saldo = NEW.saldo_anterior);
    ELSIF NEW.tipo_cuenta = 'CORRIENTE' THEN
        UPDATE public.cuentas_corriente SET saldo = saldo + variacion, actualizado_en = now()
         WHERE id = NEW.cuenta_id AND (codigo_movimiento <> 'REVERSION' OR saldo = NEW.saldo_anterior);
    ELSE
        RAISE EXCEPTION 'Tipo de cuenta de movimiento desconocido';
    END IF;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Cuenta inexistente o saldo anterior inconsistente';
    END IF;
    RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER trg_mov_cuenta
AFTER INSERT ON public.movimientos_cuenta
FOR EACH ROW EXECUTE FUNCTION public.trg_actualizar_saldo_cuenta();

INSERT INTO public.version_esquema(version) VALUES (3) ON CONFLICT DO NOTHING;
