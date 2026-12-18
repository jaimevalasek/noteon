// O `tsc` emite só JS: o `schema.sql` fica pra trás na árvore de fontes. Em dev
// isso não aparece porque `readSchemaSql` acha o arquivo em `server/src/db`,
// mas o pacote de publicação (`aioson system:publish --build`) não leva `src/` —
// sem esta cópia o app instalado sobe e a primeira migração morre em
// "schema.sql não encontrado". Copiar pro lado do `migrations.js` compilado
// satisfaz o primeiro candidato de `readSchemaSql`, sem mudar o servidor.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.join(root, 'server', 'src', 'db', 'schema.sql');
const to = path.join(root, 'server', 'dist', 'server', 'src', 'db', 'schema.sql');

fs.mkdirSync(path.dirname(to), { recursive: true });
fs.copyFileSync(from, to);

process.stdout.write(`copy-schema OK — ${path.relative(root, to)}\n`);
