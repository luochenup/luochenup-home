import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'dist');
rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });
for (const entry of ['index.html', 'style.css', 'main.js', '404.html', 'edgeone.json', 'assets']) {
  cpSync(resolve(root, entry), resolve(output, entry), { recursive: true });
}
console.log(`Built static site in ${output}`);
