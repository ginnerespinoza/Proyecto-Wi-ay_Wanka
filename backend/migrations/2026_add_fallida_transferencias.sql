-- Add REVERSION movement type
INSERT INTO tipos_movimiento (codigo, nombre)
  VALUES ('REVERSION', 'Reversión') ON CONFLICT (codigo) DO NOTHING;

-- Add FALLIDA as a valid estado for transferencias
ALTER TABLE transferencias DROP CONSTRAINT IF EXISTS transferencias_estado_check;
ALTER TABLE transferencias ADD CONSTRAINT transferencias_estado_check
  CHECK (estado IN ('COMPLETADA','REVERTIDA','PENDIENTE','FALLIDA'));
