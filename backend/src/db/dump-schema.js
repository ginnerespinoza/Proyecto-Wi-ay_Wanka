const pool = require('./pool');

async function dump() {
  const client = await pool.connect();
  try {
    const viewsRes = await client.query(`
      SELECT table_name, view_definition
      FROM information_schema.views
      WHERE table_schema = 'public'
    `);
    console.log("--- VIEWS ---");
    viewsRes.rows.forEach(r => {
      console.log(`View: ${r.table_name}`);
      console.log(`Def: ${r.view_definition.trim().substring(0, 300)}...`);
    });

    const triggersRes = await client.query(`
      SELECT trigger_name, event_manipulation, event_object_table, action_statement, action_timing
      FROM information_schema.triggers
      WHERE trigger_schema = 'public'
    `);
    console.log("\n--- TRIGGERS ---");
    triggersRes.rows.forEach(r => {
      console.log(`Trigger: ${r.trigger_name} on ${r.event_object_table} (${r.action_timing} ${r.event_manipulation})`);
      console.log(`Action: ${r.action_statement}`);
    });

    const funcsRes = await client.query(`
      SELECT routine_name, routine_type
      FROM information_schema.routines
      WHERE routine_schema = 'public'
    `);
    console.log("\n--- FUNCTIONS/ROUTINES ---");
    funcsRes.rows.forEach(r => {
      console.log(`Routine: ${r.routine_name} (${r.routine_type})`);
    });
  } catch (err) {
    console.error(err);
  } finally {
    client.release();
    await pool.end();
  }
}

dump();
