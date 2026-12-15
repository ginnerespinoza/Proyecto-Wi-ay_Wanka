-- Para un clúster recién creado exclusivamente para pruebas.
BEGIN;
DO $$
DECLARE
    socio uuid;
    prestamo uuid;
    origen uuid;
    destino uuid;
    tipo integer;
BEGIN
    IF (SELECT count(*) FROM usuarios) <> 0 OR (SELECT count(*) FROM socios) <> 0 THEN
        RAISE EXCEPTION 'Se esperaba una base sin datos personales';
    END IF;
    IF (SELECT max(version) FROM version_esquema) IS DISTINCT FROM 3 THEN
        RAISE EXCEPTION 'Versión de esquema inesperada';
    END IF;
    INSERT INTO socios(codigo,nombres,apellidos,dni) VALUES ('TEST','Prueba','Local','00000001') RETURNING id INTO socio;
    INSERT INTO prestamos(socio_id,monto,tasa_interes,num_cuotas,monto_cuota,total_interes,total_pagar,fecha_desembolso,fecha_fin_estimada)
        VALUES (socio,100,0,2,50,0,100,current_date,current_date+60) RETURNING id INTO prestamo;
    IF (SELECT count(*) FROM cuotas WHERE prestamo_id=prestamo) <> 2 OR
       (SELECT sum(monto_capital) FROM cuotas WHERE prestamo_id=prestamo) <> 100 THEN
        RAISE EXCEPTION 'Cronograma inválido';
    END IF;
    INSERT INTO cuentas_ahorro(socio_id,numero_cuenta,saldo,estado_id) VALUES (socio,'T001',100,1) RETURNING id INTO origen;
    INSERT INTO cuentas_corriente(socio_id,numero_cuenta,saldo,estado_id) VALUES (socio,'T002',0,1) RETURNING id INTO destino;
    SELECT id INTO STRICT tipo FROM tipos_movimiento WHERE codigo='TRANSFERENCIA';
    INSERT INTO movimientos_cuenta(cuenta_id,tipo_cuenta,tipo_mov_id,monto,saldo_anterior,saldo_posterior,descripcion,referencia,cuenta_destino_id,tipo_cuenta_destino)
        VALUES (origen,'AHORRO',tipo,25,100,75,'Sintética','TEST',destino,'CORRIENTE');
    INSERT INTO movimientos_cuenta(cuenta_id,tipo_cuenta,tipo_mov_id,monto,saldo_anterior,saldo_posterior,descripcion,referencia)
        VALUES (destino,'CORRIENTE',tipo,25,0,25,'Sintética','TEST');
    IF (SELECT saldo FROM cuentas_ahorro WHERE id=origen) <> 75 OR
       (SELECT saldo FROM cuentas_corriente WHERE id=destino) <> 25 THEN
        RAISE EXCEPTION 'Saldos inconsistentes';
    END IF;
END $$;
ROLLBACK;
