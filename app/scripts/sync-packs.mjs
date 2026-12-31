// Copy verified packs into the static folder. The copy is generated, not committed.
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../../data/packs', import.meta.url));
const to = fileURLToPath(new URL('../public/packs', import.meta.url));
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
