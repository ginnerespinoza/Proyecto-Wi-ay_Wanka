/* migrations/2026_add_cuenta_corriente.sql */
CREATE TABLE IF NOT EXISTS cuenta_corriente (
    id SERIAL PRIMARY KEY,
    socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE CASCADE,
    saldo NUMERIC(12,2) NOT NULL DEFAULT 0,
    limite_credito NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_cuenta_corriente_socio_id ON cuenta_corriente(socio_id);
