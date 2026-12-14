const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function poblar() {
  const client = await pool.connect();
  try {
    console.log('Poblando tablas de catálogos...\n');

    // Insertar estados_generales
    await client.query(`
      INSERT INTO estados_generales (codigo, nombre) VALUES
      ('ACTIVO', 'Activo'),
      ('INACTIVO', 'Inactivo'),
      ('BLOQUEADO', 'Bloqueado'),
      ('SUSPENDIDO', 'Suspendido')
      ON CONFLICT (codigo) DO NOTHING
    `);
    console.log('✓ estados_generales poblado');

    // Insertar roles
    await client.query(`
      INSERT INTO roles (codigo, nombre, descripcion) VALUES
      ('ADMINISTRADOR', 'Administrador', 'Control total del sistema financiero'),
      ('OPERADOR', 'Operador', 'Registro y seguimiento de operaciones'),
      ('SOCIO', 'Socio', 'Consulta de información personal')
      ON CONFLICT (codigo) DO NOTHING
    `);
    console.log('✓ roles poblado');

    // Insertar estados_prestamo
    await client.query(`
      INSERT INTO estados_prestamo (codigo, nombre) VALUES
      ('ACTIVO', 'Activo'),
      ('EN_MORA', 'En mora'),
      ('CANCELADO', 'Cancelado'),
      ('REFINANCIADO', 'Refinanciado')
      ON CONFLICT (codigo) DO NOTHING
    `);
    console.log('✓ estados_prestamo poblado');

    // Insertar estados_cuota
    await client.query(`
      INSERT INTO estados_cuota (codigo, nombre) VALUES
      ('PENDIENTE', 'Pendiente'),
      ('PAGADO', 'Pagado'),
      ('VENCIDO', 'Vencido'),
      ('PARCIAL', 'Pago parcial')
      ON CONFLICT (codigo) DO NOTHING
    `);
    console.log('✓ estados_cuota poblado');

    // Insertar tipos_movimiento
    await client.query(`
      INSERT INTO tipos_movimiento (codigo, nombre) VALUES
      ('INGRESO', 'Ingreso'),
      ('EGRESO', 'Egreso'),
      ('DEPOSITO', 'Depósito ahorro'),
      ('RETIRO', 'Retiro ahorro')
      ON CONFLICT (codigo) DO NOTHING
    `);
    console.log('✓ tipos_movimiento poblado');

    // Insertar categorias_caja
    await client.query(`
      INSERT INTO categorias_caja (nombre, aplica) VALUES
      ('Aportaciones de socios', 'INGRESO'),
      ('Recuperación préstamos', 'INGRESO'),
      ('Intereses cobrados', 'INGRESO'),
      ('Otros ingresos', 'INGRESO'),
      ('Préstamos desembolsados', 'EGRESO'),
      ('Útiles de oficina', 'EGRESO'),
      ('Servicios básicos', 'EGRESO'),
      ('Transporte', 'EGRESO'),
      ('Mantenimiento', 'EGRESO'),
      ('Reuniones', 'EGRESO'),
      ('Otros gastos', 'EGRESO')
      ON CONFLICT (nombre) DO NOTHING
    `);
    console.log('✓ categorias_caja poblado');

    // Verificar
    console.log('\n--- Verificación ---');
    const roles = await client.query('SELECT codigo, nombre FROM roles');
    console.log('Roles:', roles.rows);

    const estados = await client.query('SELECT codigo, nombre FROM estados_generales');
    console.log('Estados:', estados.rows);

    console.log('\n✓ Base de datos poblada correctamente');
  } catch (err) {
    console.error('✗ Error:', err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

poblar();