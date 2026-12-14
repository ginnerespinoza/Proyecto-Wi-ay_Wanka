-- Seed data for estados_prestamo and estados_cuota
-- These tables are referenced by prestamos.estado_id and cuotas.estado_id
-- but were never included in the original migration files.

CREATE TABLE IF NOT EXISTS estados_prestamo (
    id      SERIAL PRIMARY KEY,
    codigo  VARCHAR(20) NOT NULL UNIQUE,
    nombre  VARCHAR(60) NOT NULL
);

INSERT INTO estados_prestamo (codigo, nombre) VALUES
    ('ACTIVO',     'Activo'),
    ('PAGADO',     'Pagado'),
    ('VENCIDO',    'Vencido'),
    ('CASTIGADO',  'Castigado'),
    ('REFINAN',    'Refinanciado')
ON CONFLICT (codigo) DO NOTHING;

CREATE TABLE IF NOT EXISTS estados_cuota (
    id      SERIAL PRIMARY KEY,
    codigo  VARCHAR(20) NOT NULL UNIQUE,
    nombre  VARCHAR(60) NOT NULL
);

INSERT INTO estados_cuota (codigo, nombre) VALUES
    ('PENDIENTE', 'Pendiente'),
    ('PAGADO',    'Pagado'),
    ('VENCIDO',   'Vencido'),
    ('PARCIAL',   'Parcial')
ON CONFLICT (codigo) DO NOTHING;
