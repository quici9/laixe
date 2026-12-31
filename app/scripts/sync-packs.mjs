// Copy verified packs into the static folder. The copy is generated, not committed.
// Figures get a content hash in their URL, so a corrected figure is never mistaken for the old one.
import { createHash } from 'node:crypto';
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const from = fileURLToPath(new URL('../../data/packs', import.meta.url));
const to = fileURLToPath(new URL('../public/packs', import.meta.url));
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });

for (const name of readdirSync(to)) {
  const file = join(to, name, 'pack.json');
  const pack = JSON.parse(readFileSync(file, 'utf8'));
  for (const question of pack.questions) {
    question.images = question.images.map((image) => {
      const hash = createHash('sha256').update(readFileSync(join(to, name, 'images', image))).digest('hex');
      return `${image}?v=${hash.slice(0, 10)}`;
    });
  }
  writeFileSync(file, JSON.stringify(pack));
}
