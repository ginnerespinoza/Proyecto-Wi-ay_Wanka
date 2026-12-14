const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

async function verificar() {
  const client = await pool.connect();
  try {
    console.log('✓ Conexión a PostgreSQL exitosa\n');

    // Verificar tablas
    const tablas = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    console.log('Tablas en la base de datos:');
    tablas.rows.forEach(t => console.log('  - ' + t.table_name));

    if (tablas.rows.length === 0) {
      console.log('\n⚠ La base de datos está VACÍA. Necesitas ejecutar schema.sql');
    } else {
      // Verificar si hay roles
      const roles = await client.query('SELECT * FROM roles');
      console.log('\nRoles existentes:', roles.rows.length);
      roles.rows.forEach(r => console.log('  - ' + r.codigo + ': ' + r.nombre));

      // Verificar si hay estados_generales
      const estados = await client.query('SELECT * FROM estados_generales');
      console.log('\nEstados generales:', estados.rows.length);
      estados.rows.forEach(e => console.log('  - ' + e.codigo + ': ' + e.nombre));

      // Verificar usuarios
      const usuarios = await client.query('SELECT id, nombre, apellido, correo FROM usuarios');
      console.log('\nUsuarios registrados:', usuarios.rows.length);
      usuarios.rows.forEach(u => console.log('  - ' + u.nombre + ' ' + u.apellido + ' (' + u.correo + ')'));
    }
  } catch (err) {
    console.error('✗ Error:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.log('\nPostgreSQL no está ejecutándose. Inicia el servicio.');
    } else if (err.code === '28P01') {
      console.log('\nContraseña incorrecta en .env');
    } else if (err.code === '3D000') {
      console.log('\nBase de datos no existe. Crea la base de datos "WiñayWanka"');
    }
  } finally {
    client.release();
    await pool.end();
  }
}

verificar();