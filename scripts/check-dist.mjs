// Checks the built site before it can be released: size, required files, internal links, private data.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
// The OVH plan has 100 MB, and a restore from its panel needs half of that free.
const MAX_BYTES = 45 * 1024 * 1024;
const REQUIRED = ['index.html', '404.html', '.htaccess', 'robots.txt', 'version.json'];
const PRIVATE_DATA = [
  { name: 'phone number', pattern: /tel:|\+48[\s-]?\d{3}/ },
  { name: 'private Gmail address', pattern: /@gmail\.com/i },
];

if (!existsSync(DIST)) {
  console.error('dist/ is missing. Run "npm run build" first.');
  process.exit(1);
}

const files = readdirSync(DIST, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
const errors = REQUIRED.filter((file) => !existsSync(join(DIST, file))).map(
  (file) => `Missing ${file}`,
);

const bytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
if (bytes > MAX_BYTES) errors.push(`dist/ is ${bytes} bytes, the limit is ${MAX_BYTES}`);

for (const file of files.filter((name) => /\.(html|xml|txt|json|svg)$/.test(name))) {
  const text = readFileSync(file, 'utf8');
  const name = relative(DIST, file);
  for (const { name: label, pattern } of PRIVATE_DATA) {
    if (pattern.test(text)) errors.push(`${name} contains a ${label}`);
  }
  if (!file.endsWith('.html')) continue;
  if (/data-todo/.test(text)) errors.push(`${name} still has a placeholder`);
  for (const [, url = ''] of text.matchAll(/(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
    const path = decodeURIComponent(url.split(/[?#]/)[0] ?? '');
    const target = join(DIST, path.endsWith('/') ? `${path}index.html` : path);
    if (!existsSync(target)) errors.push(`${name} links to missing ${url}`);
    else if (statSync(target).isDirectory()) errors.push(`${name}: ${url} needs a trailing slash`);
  }
}

if (errors.length > 0) {
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}
console.log(`dist/ is ready: ${files.length} files, ${(bytes / 1024).toFixed(0)} KB`);
