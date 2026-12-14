-- Determin if a date is the second Sunday of its month
CREATE OR REPLACE FUNCTION fn_es_segundo_domingo(fecha DATE)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXTRACT(DOW FROM fecha) = 0 AND EXTRACT(DAY FROM fecha) BETWEEN 8 AND 14;
END;
$$ LANGUAGE plpgsql;