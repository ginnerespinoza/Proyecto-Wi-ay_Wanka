-- Esquema inicial y catálogos. Aplicar únicamente en una base vacía.
SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';

CREATE FUNCTION public.fn_generar_cuotas() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
$$;

CREATE FUNCTION public.fn_generar_numero_cuenta(prefijo text) RETURNS text
    LANGUAGE plpgsql
    AS $$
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
$$;

CREATE FUNCTION public.fn_generar_referencia() RETURNS text
    LANGUAGE plpgsql
    AS $$
BEGIN
    RETURN 'TRF' || TO_CHAR(NOW(), 'YYYYMMDD') ||
           UPPER(SUBSTRING(gen_random_uuid()::TEXT, 1, 8));
END;
$$;

CREATE FUNCTION public.fn_marcar_cuotas_vencidas() RETURNS void
    LANGUAGE plpgsql
    AS $$
BEGIN
    UPDATE cuotas
    SET estado_id = (SELECT id FROM estados_cuota WHERE codigo = 'VENCIDO')
    WHERE fecha_vencimiento < CURRENT_DATE
      AND estado_id = (SELECT id FROM estados_cuota WHERE codigo = 'PENDIENTE');
END;
$$;

CREATE FUNCTION public.trg_actualizar_saldo_cuenta() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
$$;

CREATE FUNCTION public.trg_ahorro_kids_actualiza_saldo() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
   IF NEW.tipo_id = (SELECT id FROM tipos_movimiento WHERE codigo='DEPOSITO') THEN
      UPDATE ahorro_kids SET saldo = saldo + NEW.monto WHERE id = NEW.ahorro_id;
   END IF;
   RETURN NEW;
END;
$$;

SET default_tablespace = '';

SET default_table_access_method = heap;

CREATE TABLE public.ahorro_kids (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    socio_id uuid NOT NULL,
    nombre_menor character varying(120) NOT NULL,
    fecha_nacimiento date,
    saldo numeric(14,2) DEFAULT 0 NOT NULL,
    estado_id smallint DEFAULT 1 NOT NULL,
    creado_en timestamp without time zone DEFAULT now(),
    actualizado_en timestamp without time zone DEFAULT now(),
    CONSTRAINT ahorro_kids_saldo_check CHECK ((saldo >= (0)::numeric))
);

CREATE TABLE public.aportaciones (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    socio_id uuid NOT NULL,
    monto numeric(14,2) NOT NULL,
    mes smallint NOT NULL,
    anio smallint NOT NULL,
    fecha_pago date NOT NULL,
    es_segundo_domingo boolean DEFAULT false,
    registrado_por uuid NOT NULL,
    observaciones text,
    creado_en timestamp without time zone DEFAULT now(),
    CONSTRAINT aportaciones_anio_check CHECK ((anio >= 2020)),
    CONSTRAINT aportaciones_mes_check CHECK (((mes >= 1) AND (mes <= 12))),
    CONSTRAINT aportaciones_monto_check CHECK ((monto > (0)::numeric))
);

CREATE TABLE public.auditoria (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tabla_origen character varying(60) NOT NULL,
    registro_id uuid NOT NULL,
    accion character varying(10) NOT NULL,
    datos_antes jsonb,
    datos_despues jsonb,
    campo_modificado character varying(60),
    usuario_id uuid,
    ip inet,
    fecha timestamp without time zone DEFAULT now(),
    CONSTRAINT auditoria_accion_check CHECK (((accion)::text = ANY ((ARRAY['INSERT'::character varying, 'UPDATE'::character varying, 'DELETE'::character varying])::text[])))
);

CREATE TABLE public.auditoria_acciones (
    id bigint NOT NULL,
    usuario_id uuid,
    accion character varying(80) NOT NULL,
    entidad character varying(50),
    entidad_id character varying(100),
    detalle jsonb,
    ip character varying(45),
    user_agent character varying(300),
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);

CREATE SEQUENCE public.auditoria_acciones_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.auditoria_acciones_id_seq OWNED BY public.auditoria_acciones.id;

CREATE TABLE public.caja_chica (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    tipo_id smallint NOT NULL,
    categoria_id smallint NOT NULL,
    monto numeric(14,2) NOT NULL,
    descripcion character varying(300) NOT NULL,
    comprobante character varying(100),
    fecha date DEFAULT CURRENT_DATE NOT NULL,
    registrado_por uuid NOT NULL,
    creado_en timestamp without time zone DEFAULT now(),
    CONSTRAINT caja_chica_monto_check CHECK ((monto > (0)::numeric))
);

CREATE TABLE public.categorias_caja (
    id smallint NOT NULL,
    nombre character varying(80) NOT NULL,
    aplica character varying(10) NOT NULL,
    CONSTRAINT categorias_caja_aplica_check CHECK (((aplica)::text = ANY ((ARRAY['INGRESO'::character varying, 'EGRESO'::character varying, 'AMBOS'::character varying])::text[])))
);

ALTER TABLE public.categorias_caja ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.categorias_caja_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.cuentas_ahorro (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    socio_id uuid NOT NULL,
    numero_cuenta character varying(20) NOT NULL,
    tipo character varying(20) DEFAULT 'AHORRO'::character varying NOT NULL,
    saldo numeric(14,2) DEFAULT 0 NOT NULL,
    tasa_interes numeric(6,4) DEFAULT 0.0025 NOT NULL,
    estado_id integer NOT NULL,
    fecha_apertura date DEFAULT CURRENT_DATE NOT NULL,
    fecha_cierre date,
    observaciones text,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT cuentas_ahorro_saldo_check CHECK ((saldo >= (0)::numeric)),
    CONSTRAINT cuentas_ahorro_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['AHORRO'::character varying, 'PLAZO_FIJO'::character varying])::text[])))
);

CREATE TABLE public.cuentas_corriente (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    socio_id uuid NOT NULL,
    numero_cuenta character varying(20) NOT NULL,
    saldo numeric(14,2) DEFAULT 0 NOT NULL,
    limite_sobregiro numeric(14,2) DEFAULT 0 NOT NULL,
    estado_id integer NOT NULL,
    fecha_apertura date DEFAULT CURRENT_DATE NOT NULL,
    fecha_cierre date,
    observaciones text,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.cuotas (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    prestamo_id uuid NOT NULL,
    numero_cuota smallint NOT NULL,
    monto_capital numeric(14,2) NOT NULL,
    monto_interes numeric(14,2) NOT NULL,
    monto_total numeric(14,2) NOT NULL,
    fecha_vencimiento date NOT NULL,
    estado_id smallint DEFAULT 1 NOT NULL
);

CREATE TABLE public.estados_cuota (
    id smallint NOT NULL,
    codigo character varying(20) NOT NULL,
    nombre character varying(60) NOT NULL
);

ALTER TABLE public.estados_cuota ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.estados_cuota_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.estados_generales (
    id smallint NOT NULL,
    codigo character varying(30) NOT NULL,
    nombre character varying(60) NOT NULL
);

ALTER TABLE public.estados_generales ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.estados_generales_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.estados_prestamo (
    id smallint NOT NULL,
    codigo character varying(20) NOT NULL,
    nombre character varying(60) NOT NULL
);

ALTER TABLE public.estados_prestamo ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.estados_prestamo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.historial_accesos (
    id bigint NOT NULL,
    usuario_id uuid NOT NULL,
    accion character varying(20) NOT NULL,
    ip inet,
    user_agent text,
    fecha timestamp without time zone DEFAULT now(),
    CONSTRAINT historial_accesos_accion_check CHECK (((accion)::text = ANY ((ARRAY['LOGIN'::character varying, 'LOGOUT'::character varying, 'LOGIN_FALLIDO'::character varying, 'BLOQUEADO'::character varying])::text[])))
);

CREATE SEQUENCE public.historial_accesos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.historial_accesos_id_seq OWNED BY public.historial_accesos.id;

CREATE TABLE public.movimientos_ahorro (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    ahorro_id uuid NOT NULL,
    tipo_id smallint NOT NULL,
    monto numeric(14,2) NOT NULL,
    saldo_anterior numeric(14,2) NOT NULL,
    saldo_posterior numeric(14,2) NOT NULL,
    descripcion character varying(300),
    fecha date DEFAULT CURRENT_DATE NOT NULL,
    registrado_por uuid NOT NULL,
    creado_en timestamp without time zone DEFAULT now(),
    CONSTRAINT movimientos_ahorro_monto_check CHECK ((monto > (0)::numeric))
);

CREATE TABLE public.movimientos_cuenta (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    cuenta_id uuid NOT NULL,
    tipo_cuenta character varying(20) NOT NULL,
    tipo_mov_id integer NOT NULL,
    monto numeric(14,2) NOT NULL,
    saldo_anterior numeric(14,2) NOT NULL,
    saldo_posterior numeric(14,2) NOT NULL,
    descripcion character varying(300) NOT NULL,
    referencia character varying(100),
    cuenta_destino_id uuid,
    tipo_cuenta_destino character varying(20),
    canal character varying(30) DEFAULT 'OFICINA'::character varying,
    registrado_por uuid,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT movimientos_cuenta_canal_check CHECK (((canal)::text = ANY ((ARRAY['OFICINA'::character varying, 'PORTAL_WEB'::character varying, 'APP_MOVIL'::character varying, 'CAJERO'::character varying])::text[]))),
    CONSTRAINT movimientos_cuenta_monto_check CHECK ((monto > (0)::numeric)),
    CONSTRAINT movimientos_cuenta_tipo_cuenta_check CHECK (((tipo_cuenta)::text = ANY ((ARRAY['AHORRO'::character varying, 'CORRIENTE'::character varying])::text[])))
);

CREATE TABLE public.notificaciones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    usuario_id uuid NOT NULL,
    tipo character varying(30) NOT NULL,
    titulo character varying(120) NOT NULL,
    mensaje text NOT NULL,
    leida boolean DEFAULT false NOT NULL,
    url_accion character varying(200),
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notificaciones_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['ALERTA'::character varying, 'INFO'::character varying, 'EXITO'::character varying, 'ADVERTENCIA'::character varying])::text[])))
);

CREATE TABLE public.pagos_cuota (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    cuota_id uuid NOT NULL,
    monto_pagado numeric(14,2) NOT NULL,
    fecha_pago date NOT NULL,
    es_segundo_domingo boolean DEFAULT false,
    mora_dias smallint DEFAULT 0,
    registrado_por uuid NOT NULL,
    observaciones text,
    creado_en timestamp without time zone DEFAULT now(),
    CONSTRAINT pagos_cuota_monto_pagado_check CHECK ((monto_pagado > (0)::numeric)),
    CONSTRAINT pagos_cuota_mora_dias_check CHECK ((mora_dias >= 0))
);

CREATE TABLE public.permisos (
    id smallint NOT NULL,
    codigo character varying(80) NOT NULL,
    nombre character varying(100) NOT NULL,
    modulo character varying(40) NOT NULL,
    accion character varying(20) NOT NULL,
    CONSTRAINT permisos_accion_check CHECK (((accion)::text = ANY ((ARRAY['VER'::character varying, 'CREAR'::character varying, 'EDITAR'::character varying, 'ELIMINAR'::character varying, 'REPORTAR'::character varying])::text[])))
);

ALTER TABLE public.permisos ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.permisos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.prestamos (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    socio_id uuid NOT NULL,
    monto numeric(14,2) NOT NULL,
    tasa_interes numeric(6,4) NOT NULL,
    num_cuotas smallint NOT NULL,
    monto_cuota numeric(14,2) NOT NULL,
    total_interes numeric(14,2) NOT NULL,
    total_pagar numeric(14,2) NOT NULL,
    fecha_desembolso date NOT NULL,
    fecha_fin_estimada date NOT NULL,
    estado_id smallint DEFAULT 1 NOT NULL,
    observaciones text,
    aprobado_por uuid,
    creado_en timestamp without time zone DEFAULT now(),
    actualizado_en timestamp without time zone DEFAULT now(),
    CONSTRAINT prestamos_monto_check CHECK ((monto > (0)::numeric)),
    CONSTRAINT prestamos_num_cuotas_check CHECK (((num_cuotas >= 1) AND (num_cuotas <= 120))),
    CONSTRAINT prestamos_tasa_interes_check CHECK ((tasa_interes >= (0)::numeric))
);

CREATE TABLE public.roles (
    id smallint NOT NULL,
    codigo character varying(30) NOT NULL,
    nombre character varying(60) NOT NULL,
    descripcion text,
    estado_id smallint DEFAULT 1 NOT NULL
);

ALTER TABLE public.roles ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.roles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.roles_permisos (
    rol_id smallint NOT NULL,
    permiso_id smallint NOT NULL
);

CREATE TABLE public.sesiones (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    usuario_id uuid NOT NULL,
    token_hash text NOT NULL,
    ip inet,
    user_agent text,
    creado_en timestamp without time zone DEFAULT now(),
    expira_en timestamp without time zone NOT NULL,
    activa boolean DEFAULT true
);

CREATE TABLE public.socios (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    usuario_id uuid,
    codigo character varying(20) NOT NULL,
    nombres character varying(80) NOT NULL,
    apellidos character varying(80) NOT NULL,
    dni character varying(15) NOT NULL,
    telefono character varying(20),
    direccion text,
    fecha_nacimiento date,
    fecha_ingreso date DEFAULT CURRENT_DATE NOT NULL,
    estado_id smallint DEFAULT 1 NOT NULL,
    creado_en timestamp without time zone DEFAULT now(),
    actualizado_en timestamp without time zone DEFAULT now(),
    email character varying(120),
    foto_url character varying(300),
    ocupacion character varying(120),
    ingreso_mensual numeric(14,2),
    genero character(1),
    estado_civil character varying(20),
    CONSTRAINT socios_estado_civil_check CHECK (((estado_civil)::text = ANY ((ARRAY['SOLTERO'::character varying, 'CASADO'::character varying, 'DIVORCIADO'::character varying, 'VIUDO'::character varying, 'CONVIVIENTE'::character varying])::text[]))),
    CONSTRAINT socios_genero_check CHECK ((genero = ANY (ARRAY['M'::bpchar, 'F'::bpchar, 'O'::bpchar])))
);

CREATE TABLE public.solicitudes_prestamo (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    socio_id uuid NOT NULL,
    monto_solicitado numeric(14,2) NOT NULL,
    num_cuotas integer NOT NULL,
    tasa_interes numeric(6,4) DEFAULT 0.02 NOT NULL,
    proposito character varying(300),
    estado character varying(20) DEFAULT 'PENDIENTE'::character varying NOT NULL,
    observaciones_socio text,
    observaciones_admin text,
    revisado_por uuid,
    revisado_en timestamp with time zone,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT solicitudes_prestamo_estado_check CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'APROBADA'::character varying, 'RECHAZADA'::character varying, 'DESEMBOLSADA'::character varying])::text[]))),
    CONSTRAINT solicitudes_prestamo_monto_solicitado_check CHECK ((monto_solicitado > (0)::numeric)),
    CONSTRAINT solicitudes_prestamo_num_cuotas_check CHECK (((num_cuotas >= 1) AND (num_cuotas <= 120)))
);

CREATE TABLE public.tarjetas (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    socio_id uuid NOT NULL,
    cuenta_id uuid,
    tipo_cuenta character varying(20),
    tipo_tarjeta character varying(20) NOT NULL,
    numero_tarjeta character varying(19) NOT NULL,
    numero_enmascarado character varying(19) NOT NULL,
    titular character varying(120) NOT NULL,
    fecha_vencimiento date NOT NULL,
    cvv_hash character varying(255),
    limite_credito numeric(14,2) DEFAULT 0,
    saldo_utilizado numeric(14,2) DEFAULT 0,
    estado_id integer NOT NULL,
    pin_hash character varying(255),
    intentos_pin integer DEFAULT 0,
    bloqueada_hasta timestamp with time zone,
    fecha_emision date DEFAULT CURRENT_DATE NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT tarjetas_tipo_cuenta_check CHECK (((tipo_cuenta)::text = ANY ((ARRAY['AHORRO'::character varying, 'CORRIENTE'::character varying])::text[]))),
    CONSTRAINT tarjetas_tipo_tarjeta_check CHECK (((tipo_tarjeta)::text = ANY ((ARRAY['DEBITO'::character varying, 'CREDITO'::character varying])::text[])))
);

CREATE TABLE public.tipos_movimiento (
    id smallint NOT NULL,
    codigo character varying(20) NOT NULL,
    nombre character varying(60) NOT NULL
);

ALTER TABLE public.tipos_movimiento ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.tipos_movimiento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);

CREATE TABLE public.transferencias (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    cuenta_origen_id uuid NOT NULL,
    tipo_origen character varying(20) NOT NULL,
    cuenta_destino_id uuid NOT NULL,
    tipo_destino character varying(20) NOT NULL,
    monto numeric(14,2) NOT NULL,
    descripcion character varying(300),
    referencia character varying(50) NOT NULL,
    estado character varying(20) DEFAULT 'COMPLETADA'::character varying NOT NULL,
    registrado_por uuid,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT transferencias_estado_check CHECK (((estado)::text = ANY ((ARRAY['COMPLETADA'::character varying, 'REVERTIDA'::character varying, 'PENDIENTE'::character varying])::text[]))),
    CONSTRAINT transferencias_monto_check CHECK ((monto > (0)::numeric)),
    CONSTRAINT transferencias_tipo_destino_check CHECK (((tipo_destino)::text = ANY ((ARRAY['AHORRO'::character varying, 'CORRIENTE'::character varying])::text[]))),
    CONSTRAINT transferencias_tipo_origen_check CHECK (((tipo_origen)::text = ANY ((ARRAY['AHORRO'::character varying, 'CORRIENTE'::character varying])::text[])))
);

CREATE TABLE public.usuarios (
    id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    nombre character varying(60) NOT NULL,
    apellido character varying(60) NOT NULL,
    correo character varying(120) NOT NULL,
    password_hash text NOT NULL,
    estado_id smallint DEFAULT 1 NOT NULL,
    intentos_fallidos smallint DEFAULT 0,
    bloqueado_hasta timestamp without time zone,
    creado_en timestamp without time zone DEFAULT now(),
    actualizado_en timestamp without time zone DEFAULT now(),
    ultimo_acceso timestamp without time zone,
    baja_observaciones text,
    baja_en timestamp with time zone,
    telefono character varying(20),
    foto_url character varying(300),
    debe_cambiar_password boolean DEFAULT false,
    CONSTRAINT usuarios_intentos_fallidos_check CHECK ((intentos_fallidos >= 0))
);

CREATE TABLE public.usuarios_roles (
    usuario_id uuid NOT NULL,
    rol_id smallint NOT NULL,
    asignado_en timestamp without time zone DEFAULT now(),
    asignado_por uuid
);

CREATE VIEW public.v_alertas_cuotas AS
 SELECT c.id AS cuota_id,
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
   FROM (((public.cuotas c
     JOIN public.prestamos p ON ((p.id = c.prestamo_id)))
     JOIN public.socios s ON ((s.id = p.socio_id)))
     JOIN public.estados_cuota ec ON ((ec.id = c.estado_id)))
  WHERE ((ec.codigo)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'VENCIDO'::character varying])::text[]))
  ORDER BY GREATEST(0, (CURRENT_DATE - c.fecha_vencimiento)) DESC, c.fecha_vencimiento;

CREATE VIEW public.v_aportaciones_anuales AS
 SELECT s.id AS socio_id,
    s.nombres,
    s.apellidos,
    s.codigo,
    a.anio,
    sum(a.monto) AS total_aportado,
    count(*) AS meses_pagados,
    jsonb_object_agg(a.mes, jsonb_build_object('monto', a.monto, 'es_segundo_domingo', a.es_segundo_domingo)) AS meses
   FROM (public.aportaciones a
     JOIN public.socios s ON ((s.id = a.socio_id)))
  GROUP BY s.id, s.nombres, s.apellidos, s.codigo, a.anio;

CREATE VIEW public.v_cuentas_socio AS
 SELECT s.id AS socio_id,
    s.codigo,
    s.nombres,
    s.apellidos,
    ca.id AS cuenta_ahorro_id,
    ca.numero_cuenta AS num_ahorro,
    ca.saldo AS saldo_ahorro,
    cc.id AS cuenta_corriente_id,
    cc.numero_cuenta AS num_corriente,
    cc.saldo AS saldo_corriente,
    (COALESCE(ca.saldo, (0)::numeric) + COALESCE(cc.saldo, (0)::numeric)) AS saldo_total
   FROM ((public.socios s
     LEFT JOIN public.cuentas_ahorro ca ON (((ca.socio_id = s.id) AND (ca.estado_id = ( SELECT estados_generales.id
           FROM public.estados_generales
          WHERE ((estados_generales.codigo)::text = 'ACTIVO'::text))))))
     LEFT JOIN public.cuentas_corriente cc ON (((cc.socio_id = s.id) AND (cc.estado_id = ( SELECT estados_generales.id
           FROM public.estados_generales
          WHERE ((estados_generales.codigo)::text = 'ACTIVO'::text))))));

CREATE VIEW public.v_dashboard_kpis AS
 SELECT ( SELECT count(*) AS count
           FROM public.socios
          WHERE (socios.estado_id = ( SELECT estados_generales.id
                   FROM public.estados_generales
                  WHERE ((estados_generales.codigo)::text = 'ACTIVO'::text)))) AS total_socios_activos,
    ( SELECT count(*) AS count
           FROM public.prestamos
          WHERE (prestamos.estado_id = ( SELECT estados_prestamo.id
                   FROM public.estados_prestamo
                  WHERE ((estados_prestamo.codigo)::text = 'ACTIVO'::text)))) AS prestamos_activos,
    ( SELECT COALESCE(sum(prestamos.monto), (0)::numeric) AS "coalesce"
           FROM public.prestamos
          WHERE (prestamos.estado_id = ( SELECT estados_prestamo.id
                   FROM public.estados_prestamo
                  WHERE ((estados_prestamo.codigo)::text = 'ACTIVO'::text)))) AS monto_prestamos_activos,
    ( SELECT COALESCE(sum(aportaciones.monto), (0)::numeric) AS "coalesce"
           FROM public.aportaciones
          WHERE ((aportaciones.anio)::numeric = EXTRACT(year FROM CURRENT_DATE))) AS aportaciones_anio_actual,
    ( SELECT COALESCE(sum(ahorro_kids.saldo), (0)::numeric) AS "coalesce"
           FROM public.ahorro_kids
          WHERE (ahorro_kids.estado_id = ( SELECT estados_generales.id
                   FROM public.estados_generales
                  WHERE ((estados_generales.codigo)::text = 'ACTIVO'::text)))) AS total_ahorro_kids,
    ( SELECT COALESCE(sum(cuentas_ahorro.saldo), (0)::numeric) AS "coalesce"
           FROM public.cuentas_ahorro
          WHERE (cuentas_ahorro.estado_id = ( SELECT estados_generales.id
                   FROM public.estados_generales
                  WHERE ((estados_generales.codigo)::text = 'ACTIVO'::text)))) AS total_cuentas_ahorro,
    ( SELECT COALESCE(sum(cuentas_corriente.saldo), (0)::numeric) AS "coalesce"
           FROM public.cuentas_corriente
          WHERE (cuentas_corriente.estado_id = ( SELECT estados_generales.id
                   FROM public.estados_generales
                  WHERE ((estados_generales.codigo)::text = 'ACTIVO'::text)))) AS total_cuentas_corriente,
    ( SELECT count(*) AS count
           FROM public.tarjetas
          WHERE (tarjetas.estado_id = ( SELECT estados_generales.id
                   FROM public.estados_generales
                  WHERE ((estados_generales.codigo)::text = 'ACTIVO'::text)))) AS tarjetas_activas,
    ( SELECT count(*) AS count
           FROM public.solicitudes_prestamo
          WHERE ((solicitudes_prestamo.estado)::text = 'PENDIENTE'::text)) AS solicitudes_pendientes,
    (COALESCE(( SELECT sum(cc2.monto) AS sum
           FROM (public.caja_chica cc2
             JOIN public.tipos_movimiento tm2 ON (((tm2.id = cc2.tipo_id) AND ((tm2.codigo)::text = 'INGRESO'::text))))
          WHERE (EXTRACT(year FROM cc2.fecha) = EXTRACT(year FROM CURRENT_DATE))), (0)::numeric) - COALESCE(( SELECT sum(cc3.monto) AS sum
           FROM (public.caja_chica cc3
             JOIN public.tipos_movimiento tm3 ON (((tm3.id = cc3.tipo_id) AND ((tm3.codigo)::text = 'EGRESO'::text))))
          WHERE (EXTRACT(year FROM cc3.fecha) = EXTRACT(year FROM CURRENT_DATE))), (0)::numeric)) AS saldo_caja_chica,
    ( SELECT count(*) AS count
           FROM (public.cuotas c
             JOIN public.estados_cuota ec ON (((ec.id = c.estado_id) AND ((ec.codigo)::text = 'VENCIDO'::text))))) AS cuotas_vencidas;

CREATE VIEW public.v_estado_financiero_socio AS
 SELECT id AS socio_id,
    codigo,
    nombres,
    apellidos,
    ( SELECT count(*) AS count
           FROM public.prestamos p
          WHERE ((p.socio_id = s.id) AND (p.estado_id = ( SELECT estados_prestamo.id
                   FROM public.estados_prestamo
                  WHERE ((estados_prestamo.codigo)::text = 'ACTIVO'::text))))) AS prestamos_activos,
    ( SELECT COALESCE(sum(p.monto), (0)::numeric) AS "coalesce"
           FROM public.prestamos p
          WHERE ((p.socio_id = s.id) AND (p.estado_id = ( SELECT estados_prestamo.id
                   FROM public.estados_prestamo
                  WHERE ((estados_prestamo.codigo)::text = 'ACTIVO'::text))))) AS total_prestamos_activos,
    ( SELECT COALESCE(sum(ak.saldo), (0)::numeric) AS "coalesce"
           FROM public.ahorro_kids ak
          WHERE ((ak.socio_id = s.id) AND (ak.estado_id = ( SELECT estados_generales.id
                   FROM public.estados_generales
                  WHERE ((estados_generales.codigo)::text = 'ACTIVO'::text))))) AS ahorro_kids_saldo
   FROM public.socios s;

CREATE VIEW public.v_extracto_cuenta AS
 SELECT mc.id,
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
    (((u.nombre)::text || ' '::text) || (u.apellido)::text) AS registrado_por_nombre
   FROM ((public.movimientos_cuenta mc
     JOIN public.tipos_movimiento tm ON ((tm.id = mc.tipo_mov_id)))
     LEFT JOIN public.usuarios u ON ((u.id = mc.registrado_por)));

CREATE VIEW public.v_saldo_caja_chica AS
 SELECT sum(
        CASE
            WHEN ((tm.codigo)::text = 'INGRESO'::text) THEN cc.monto
            ELSE (0)::numeric
        END) AS total_ingresos,
    sum(
        CASE
            WHEN ((tm.codigo)::text = 'EGRESO'::text) THEN cc.monto
            ELSE (0)::numeric
        END) AS total_egresos,
    sum(
        CASE
            WHEN ((tm.codigo)::text = 'INGRESO'::text) THEN cc.monto
            ELSE (- cc.monto)
        END) AS saldo_actual
   FROM (public.caja_chica cc
     JOIN public.tipos_movimiento tm ON ((tm.id = cc.tipo_id)));

CREATE VIEW public.v_tabla_amortizacion AS
SELECT
    NULL::uuid AS prestamo_id,
    NULL::smallint AS numero_cuota,
    NULL::numeric(14,2) AS monto_capital,
    NULL::numeric(14,2) AS monto_interes,
    NULL::numeric(14,2) AS monto_total,
    NULL::date AS fecha_vencimiento,
    NULL::numeric AS total_pagado,
    NULL::numeric AS saldo_pendiente,
    NULL::character varying(20) AS estado_cuota;

ALTER TABLE ONLY public.auditoria_acciones ALTER COLUMN id SET DEFAULT nextval('public.auditoria_acciones_id_seq'::regclass);

ALTER TABLE ONLY public.historial_accesos ALTER COLUMN id SET DEFAULT nextval('public.historial_accesos_id_seq'::regclass);

INSERT INTO public.categorias_caja (id, nombre, aplica) OVERRIDING SYSTEM VALUE VALUES
    ('1', 'Aportaciones de socios', 'INGRESO'),
    ('2', 'Recuperación préstamos', 'INGRESO'),
    ('3', 'Intereses cobrados', 'INGRESO'),
    ('4', 'Otros ingresos', 'INGRESO'),
    ('5', 'Préstamos desembolsados', 'EGRESO'),
    ('6', 'Útiles de oficina', 'EGRESO'),
    ('7', 'Servicios básicos', 'EGRESO'),
    ('8', 'Transporte', 'EGRESO'),
    ('9', 'Mantenimiento', 'EGRESO'),
    ('10', 'Reuniones', 'EGRESO'),
    ('11', 'Otros gastos', 'EGRESO'),
    ('12', 'Cuotas de socios', 'INGRESO'),
    ('13', 'Intereses de préstamos', 'INGRESO'),
    ('14', 'Multas y penalidades', 'INGRESO'),
    ('15', 'Donaciones recibidas', 'INGRESO'),
    ('20', 'Eventos institucionales', 'EGRESO'),
    ('21', 'Gastos administrativos', 'EGRESO'),
    ('22', 'Otros egresos', 'EGRESO');

INSERT INTO public.estados_cuota (id, codigo, nombre) OVERRIDING SYSTEM VALUE VALUES
    ('1', 'PENDIENTE', 'Pendiente'),
    ('2', 'PAGADO', 'Pagado'),
    ('3', 'VENCIDO', 'Vencido'),
    ('4', 'PARCIAL', 'Pago parcial');

INSERT INTO public.estados_generales (id, codigo, nombre) OVERRIDING SYSTEM VALUE VALUES
    ('1', 'ACTIVO', 'Activo'),
    ('2', 'INACTIVO', 'Inactivo'),
    ('3', 'BLOQUEADO', 'Bloqueado'),
    ('4', 'SUSPENDIDO', 'Suspendido'),
    ('14', 'BLOQUEADA', 'Bloqueada'),
    ('15', 'CANCELADA', 'Cancelada'),
    ('16', 'PENDIENTE', 'Pendiente');

INSERT INTO public.estados_prestamo (id, codigo, nombre) OVERRIDING SYSTEM VALUE VALUES
    ('1', 'ACTIVO', 'Activo'),
    ('2', 'EN_MORA', 'En mora'),
    ('3', 'CANCELADO', 'Cancelado'),
    ('4', 'REFINANCIADO', 'Refinanciado');



INSERT INTO public.roles (id, codigo, nombre, descripcion, estado_id) OVERRIDING SYSTEM VALUE VALUES
    ('1', 'ADMINISTRADOR', 'Administrador', 'Control total del sistema financiero', '1'),
    ('2', 'OPERADOR', 'Operador', 'Registro y seguimiento de operaciones', '1'),
    ('3', 'SOCIO', 'Socio', 'Consulta de información personal', '1');



INSERT INTO public.tipos_movimiento (id, codigo, nombre) OVERRIDING SYSTEM VALUE VALUES
    ('1', 'INGRESO', 'Ingreso'),
    ('2', 'EGRESO', 'Egreso'),
    ('3', 'DEPOSITO', 'Depósito ahorro'),
    ('4', 'RETIRO', 'Retiro ahorro'),
    ('12', 'TRANSFERENCIA', 'Transferencia');

SELECT pg_catalog.setval('public.categorias_caja_id_seq', 22, true);

SELECT pg_catalog.setval('public.estados_cuota_id_seq', 4, true);

SELECT pg_catalog.setval('public.estados_generales_id_seq', 16, true);

SELECT pg_catalog.setval('public.estados_prestamo_id_seq', 4, true);

SELECT pg_catalog.setval('public.permisos_id_seq', 1, false);

SELECT pg_catalog.setval('public.roles_id_seq', 3, true);

SELECT pg_catalog.setval('public.tipos_movimiento_id_seq', 12, true);

ALTER TABLE ONLY public.ahorro_kids
    ADD CONSTRAINT ahorro_kids_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.aportaciones
    ADD CONSTRAINT aportaciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.aportaciones
    ADD CONSTRAINT aportaciones_socio_id_mes_anio_key UNIQUE (socio_id, mes, anio);

ALTER TABLE ONLY public.auditoria_acciones
    ADD CONSTRAINT auditoria_acciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.auditoria
    ADD CONSTRAINT auditoria_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.caja_chica
    ADD CONSTRAINT caja_chica_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.categorias_caja
    ADD CONSTRAINT categorias_caja_nombre_key UNIQUE (nombre);

ALTER TABLE ONLY public.categorias_caja
    ADD CONSTRAINT categorias_caja_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cuentas_ahorro
    ADD CONSTRAINT cuentas_ahorro_numero_cuenta_key UNIQUE (numero_cuenta);

ALTER TABLE ONLY public.cuentas_ahorro
    ADD CONSTRAINT cuentas_ahorro_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cuentas_corriente
    ADD CONSTRAINT cuentas_corriente_numero_cuenta_key UNIQUE (numero_cuenta);

ALTER TABLE ONLY public.cuentas_corriente
    ADD CONSTRAINT cuentas_corriente_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cuotas
    ADD CONSTRAINT cuotas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.cuotas
    ADD CONSTRAINT cuotas_prestamo_id_numero_cuota_key UNIQUE (prestamo_id, numero_cuota);

ALTER TABLE ONLY public.estados_cuota
    ADD CONSTRAINT estados_cuota_codigo_key UNIQUE (codigo);

ALTER TABLE ONLY public.estados_cuota
    ADD CONSTRAINT estados_cuota_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.estados_generales
    ADD CONSTRAINT estados_generales_codigo_key UNIQUE (codigo);

ALTER TABLE ONLY public.estados_generales
    ADD CONSTRAINT estados_generales_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.estados_prestamo
    ADD CONSTRAINT estados_prestamo_codigo_key UNIQUE (codigo);

ALTER TABLE ONLY public.estados_prestamo
    ADD CONSTRAINT estados_prestamo_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.historial_accesos
    ADD CONSTRAINT historial_accesos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.movimientos_ahorro
    ADD CONSTRAINT movimientos_ahorro_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.movimientos_cuenta
    ADD CONSTRAINT movimientos_cuenta_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notificaciones
    ADD CONSTRAINT notificaciones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.pagos_cuota
    ADD CONSTRAINT pagos_cuota_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.permisos
    ADD CONSTRAINT permisos_codigo_key UNIQUE (codigo);

ALTER TABLE ONLY public.permisos
    ADD CONSTRAINT permisos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.prestamos
    ADD CONSTRAINT prestamos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_codigo_key UNIQUE (codigo);

ALTER TABLE ONLY public.roles_permisos
    ADD CONSTRAINT roles_permisos_pkey PRIMARY KEY (rol_id, permiso_id);

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sesiones
    ADD CONSTRAINT sesiones_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.socios
    ADD CONSTRAINT socios_codigo_key UNIQUE (codigo);

ALTER TABLE ONLY public.socios
    ADD CONSTRAINT socios_dni_key UNIQUE (dni);

ALTER TABLE ONLY public.socios
    ADD CONSTRAINT socios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.socios
    ADD CONSTRAINT socios_usuario_id_key UNIQUE (usuario_id);

ALTER TABLE ONLY public.solicitudes_prestamo
    ADD CONSTRAINT solicitudes_prestamo_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tarjetas
    ADD CONSTRAINT tarjetas_numero_tarjeta_key UNIQUE (numero_tarjeta);

ALTER TABLE ONLY public.tarjetas
    ADD CONSTRAINT tarjetas_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.tipos_movimiento
    ADD CONSTRAINT tipos_movimiento_codigo_key UNIQUE (codigo);

ALTER TABLE ONLY public.tipos_movimiento
    ADD CONSTRAINT tipos_movimiento_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.transferencias
    ADD CONSTRAINT transferencias_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.transferencias
    ADD CONSTRAINT transferencias_referencia_key UNIQUE (referencia);

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_correo_key UNIQUE (correo);

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.usuarios_roles
    ADD CONSTRAINT usuarios_roles_pkey PRIMARY KEY (usuario_id, rol_id);

CREATE INDEX idx_accesos_fecha ON public.historial_accesos USING btree (fecha);

CREATE INDEX idx_accesos_usuario ON public.historial_accesos USING btree (usuario_id);

CREATE INDEX idx_ahorro_socio ON public.ahorro_kids USING btree (socio_id);

CREATE INDEX idx_aportaciones_anio ON public.aportaciones USING btree (anio, mes);

CREATE INDEX idx_aportaciones_socio ON public.aportaciones USING btree (socio_id);

CREATE INDEX idx_auditoria_entidad ON public.auditoria_acciones USING btree (entidad, entidad_id);

CREATE INDEX idx_auditoria_fecha ON public.auditoria_acciones USING btree (creado_en DESC);

CREATE INDEX idx_auditoria_usuario ON public.auditoria_acciones USING btree (usuario_id);

CREATE INDEX idx_caja_categoria ON public.caja_chica USING btree (categoria_id);

CREATE INDEX idx_caja_fecha ON public.caja_chica USING btree (fecha);

CREATE INDEX idx_caja_tipo ON public.caja_chica USING btree (tipo_id);

CREATE INDEX idx_cuentas_ahorro_numero ON public.cuentas_ahorro USING btree (numero_cuenta);

CREATE INDEX idx_cuentas_ahorro_socio ON public.cuentas_ahorro USING btree (socio_id);

CREATE INDEX idx_cuentas_corriente_numero ON public.cuentas_corriente USING btree (numero_cuenta);

CREATE INDEX idx_cuentas_corriente_socio ON public.cuentas_corriente USING btree (socio_id);

CREATE INDEX idx_cuotas_estado ON public.cuotas USING btree (estado_id);

CREATE INDEX idx_cuotas_prestamo ON public.cuotas USING btree (prestamo_id);

CREATE INDEX idx_cuotas_vencimiento ON public.cuotas USING btree (fecha_vencimiento);

CREATE INDEX idx_mov_ahorro_fecha ON public.movimientos_ahorro USING btree (fecha);

CREATE INDEX idx_mov_ahorro_id ON public.movimientos_ahorro USING btree (ahorro_id);

CREATE INDEX idx_mov_cuenta_fecha ON public.movimientos_cuenta USING btree (creado_en DESC);

CREATE INDEX idx_mov_cuenta_id ON public.movimientos_cuenta USING btree (cuenta_id);

CREATE INDEX idx_notif_fecha ON public.notificaciones USING btree (creado_en DESC);

CREATE INDEX idx_notif_usuario ON public.notificaciones USING btree (usuario_id, leida);

CREATE INDEX idx_pagos_cuota ON public.pagos_cuota USING btree (cuota_id);

CREATE INDEX idx_pagos_fecha ON public.pagos_cuota USING btree (fecha_pago);

CREATE INDEX idx_prestamos_estado ON public.prestamos USING btree (estado_id);

CREATE INDEX idx_prestamos_socio ON public.prestamos USING btree (socio_id);

CREATE INDEX idx_sesiones_token ON public.sesiones USING btree (token_hash);

CREATE INDEX idx_sesiones_usuario ON public.sesiones USING btree (usuario_id);

CREATE INDEX idx_socios_codigo ON public.socios USING btree (codigo);

CREATE INDEX idx_socios_dni ON public.socios USING btree (dni);

CREATE INDEX idx_socios_estado ON public.socios USING btree (estado_id);

CREATE INDEX idx_socios_usuario ON public.socios USING btree (usuario_id);

CREATE INDEX idx_solicitudes_estado ON public.solicitudes_prestamo USING btree (estado);

CREATE INDEX idx_solicitudes_socio ON public.solicitudes_prestamo USING btree (socio_id);

CREATE INDEX idx_tarjetas_numero ON public.tarjetas USING btree (numero_tarjeta);

CREATE INDEX idx_tarjetas_socio ON public.tarjetas USING btree (socio_id);

CREATE INDEX idx_transferencias_destino ON public.transferencias USING btree (cuenta_destino_id);

CREATE INDEX idx_transferencias_origen ON public.transferencias USING btree (cuenta_origen_id);

CREATE INDEX idx_usuarios_correo ON public.usuarios USING btree (correo);

CREATE INDEX idx_usuarios_estado ON public.usuarios USING btree (estado_id);

CREATE OR REPLACE VIEW public.v_tabla_amortizacion AS
 SELECT p.id AS prestamo_id,
    c.numero_cuota,
    c.monto_capital,
    c.monto_interes,
    c.monto_total,
    c.fecha_vencimiento,
    COALESCE(sum(pc.monto_pagado), (0)::numeric) AS total_pagado,
    (c.monto_total - COALESCE(sum(pc.monto_pagado), (0)::numeric)) AS saldo_pendiente,
    ec.codigo AS estado_cuota
   FROM (((public.prestamos p
     JOIN public.cuotas c ON ((c.prestamo_id = p.id)))
     LEFT JOIN public.pagos_cuota pc ON ((pc.cuota_id = c.id)))
     JOIN public.estados_cuota ec ON ((ec.id = c.estado_id)))
  GROUP BY p.id, c.id, ec.codigo;

CREATE TRIGGER trg_ahorro_kids_deposito AFTER INSERT ON public.movimientos_ahorro FOR EACH ROW EXECUTE FUNCTION public.trg_ahorro_kids_actualiza_saldo();

CREATE TRIGGER trg_generar_cuotas AFTER INSERT ON public.prestamos FOR EACH ROW EXECUTE FUNCTION public.fn_generar_cuotas();

CREATE TRIGGER trg_mov_cuenta AFTER INSERT ON public.movimientos_cuenta FOR EACH ROW EXECUTE FUNCTION public.trg_actualizar_saldo_cuenta();

ALTER TABLE ONLY public.ahorro_kids
    ADD CONSTRAINT ahorro_kids_estado_id_fkey FOREIGN KEY (estado_id) REFERENCES public.estados_generales(id);

ALTER TABLE ONLY public.ahorro_kids
    ADD CONSTRAINT ahorro_kids_socio_id_fkey FOREIGN KEY (socio_id) REFERENCES public.socios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.aportaciones
    ADD CONSTRAINT aportaciones_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.aportaciones
    ADD CONSTRAINT aportaciones_socio_id_fkey FOREIGN KEY (socio_id) REFERENCES public.socios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.auditoria_acciones
    ADD CONSTRAINT auditoria_acciones_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.auditoria
    ADD CONSTRAINT auditoria_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.caja_chica
    ADD CONSTRAINT caja_chica_categoria_id_fkey FOREIGN KEY (categoria_id) REFERENCES public.categorias_caja(id);

ALTER TABLE ONLY public.caja_chica
    ADD CONSTRAINT caja_chica_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.caja_chica
    ADD CONSTRAINT caja_chica_tipo_id_fkey FOREIGN KEY (tipo_id) REFERENCES public.tipos_movimiento(id);

ALTER TABLE ONLY public.cuentas_ahorro
    ADD CONSTRAINT cuentas_ahorro_estado_id_fkey FOREIGN KEY (estado_id) REFERENCES public.estados_generales(id);

ALTER TABLE ONLY public.cuentas_ahorro
    ADD CONSTRAINT cuentas_ahorro_socio_id_fkey FOREIGN KEY (socio_id) REFERENCES public.socios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.cuentas_corriente
    ADD CONSTRAINT cuentas_corriente_estado_id_fkey FOREIGN KEY (estado_id) REFERENCES public.estados_generales(id);

ALTER TABLE ONLY public.cuentas_corriente
    ADD CONSTRAINT cuentas_corriente_socio_id_fkey FOREIGN KEY (socio_id) REFERENCES public.socios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.cuotas
    ADD CONSTRAINT cuotas_estado_id_fkey FOREIGN KEY (estado_id) REFERENCES public.estados_cuota(id);

ALTER TABLE ONLY public.cuotas
    ADD CONSTRAINT cuotas_prestamo_id_fkey FOREIGN KEY (prestamo_id) REFERENCES public.prestamos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.historial_accesos
    ADD CONSTRAINT historial_accesos_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.movimientos_ahorro
    ADD CONSTRAINT movimientos_ahorro_ahorro_id_fkey FOREIGN KEY (ahorro_id) REFERENCES public.ahorro_kids(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.movimientos_ahorro
    ADD CONSTRAINT movimientos_ahorro_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.movimientos_ahorro
    ADD CONSTRAINT movimientos_ahorro_tipo_id_fkey FOREIGN KEY (tipo_id) REFERENCES public.tipos_movimiento(id);

ALTER TABLE ONLY public.movimientos_cuenta
    ADD CONSTRAINT movimientos_cuenta_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.movimientos_cuenta
    ADD CONSTRAINT movimientos_cuenta_tipo_mov_id_fkey FOREIGN KEY (tipo_mov_id) REFERENCES public.tipos_movimiento(id);

ALTER TABLE ONLY public.notificaciones
    ADD CONSTRAINT notificaciones_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.pagos_cuota
    ADD CONSTRAINT pagos_cuota_cuota_id_fkey FOREIGN KEY (cuota_id) REFERENCES public.cuotas(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.pagos_cuota
    ADD CONSTRAINT pagos_cuota_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.prestamos
    ADD CONSTRAINT prestamos_aprobado_por_fkey FOREIGN KEY (aprobado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.prestamos
    ADD CONSTRAINT prestamos_estado_id_fkey FOREIGN KEY (estado_id) REFERENCES public.estados_prestamo(id);

ALTER TABLE ONLY public.prestamos
    ADD CONSTRAINT prestamos_socio_id_fkey FOREIGN KEY (socio_id) REFERENCES public.socios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_estado_id_fkey FOREIGN KEY (estado_id) REFERENCES public.estados_generales(id);

ALTER TABLE ONLY public.roles_permisos
    ADD CONSTRAINT roles_permisos_permiso_id_fkey FOREIGN KEY (permiso_id) REFERENCES public.permisos(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.roles_permisos
    ADD CONSTRAINT roles_permisos_rol_id_fkey FOREIGN KEY (rol_id) REFERENCES public.roles(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.sesiones
    ADD CONSTRAINT sesiones_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.socios
    ADD CONSTRAINT socios_estado_id_fkey FOREIGN KEY (estado_id) REFERENCES public.estados_generales(id);

ALTER TABLE ONLY public.socios
    ADD CONSTRAINT socios_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.solicitudes_prestamo
    ADD CONSTRAINT solicitudes_prestamo_revisado_por_fkey FOREIGN KEY (revisado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.solicitudes_prestamo
    ADD CONSTRAINT solicitudes_prestamo_socio_id_fkey FOREIGN KEY (socio_id) REFERENCES public.socios(id);

ALTER TABLE ONLY public.tarjetas
    ADD CONSTRAINT tarjetas_estado_id_fkey FOREIGN KEY (estado_id) REFERENCES public.estados_generales(id);

ALTER TABLE ONLY public.tarjetas
    ADD CONSTRAINT tarjetas_socio_id_fkey FOREIGN KEY (socio_id) REFERENCES public.socios(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.transferencias
    ADD CONSTRAINT transferencias_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_estado_id_fkey FOREIGN KEY (estado_id) REFERENCES public.estados_generales(id);

ALTER TABLE ONLY public.usuarios_roles
    ADD CONSTRAINT usuarios_roles_asignado_por_fkey FOREIGN KEY (asignado_por) REFERENCES public.usuarios(id);

ALTER TABLE ONLY public.usuarios_roles
    ADD CONSTRAINT usuarios_roles_rol_id_fkey FOREIGN KEY (rol_id) REFERENCES public.roles(id);

ALTER TABLE ONLY public.usuarios_roles
    ADD CONSTRAINT usuarios_roles_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;
