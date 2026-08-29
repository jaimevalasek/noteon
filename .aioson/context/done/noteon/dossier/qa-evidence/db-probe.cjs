/** Confere o banco do produto no disco: tabelas, versao e conteudo. */
const Database = require('better-sqlite3');

const db = new Database('data/noteon.db', { readonly: true });
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
  .all()
  .map((row) => row.name);

console.log('data/noteon.db tabelas :', tables.join(', '));
console.log('data/noteon.db version :', db.pragma('user_version', { simple: true }));
console.log('noteons                :', db.prepare('SELECT COUNT(*) AS c FROM noteons').get().c);
console.log(
  'outline_nodes          :',
  db.prepare('SELECT COUNT(*) AS c FROM outline_nodes').get().c
);
db.close();

const clave = new Database('data/clave.db', { readonly: true });
const claveTables = clave
  .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
  .all()
  .map((row) => row.name);
console.log('data/clave.db tabelas  :', claveTables.join(', '));
console.log('data/clave.db version  :', clave.pragma('user_version', { simple: true }));
clave.close();
