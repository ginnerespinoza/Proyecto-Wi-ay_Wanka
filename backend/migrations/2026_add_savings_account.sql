/* migrations/2026_add_savings_account.sql */
CREATE TABLE IF NOT EXISTS cuentas_ahorro (
    id SERIAL PRIMARY KEY,
    socio_id UUID NOT NULL REFERENCES socios(id) ON DELETE CASCADE,
    balance NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for quick lookup by socio
CREATE INDEX IF NOT EXISTS idx_cuentas_ahorro_socio_id ON cuentas_ahorro(socio_id);
