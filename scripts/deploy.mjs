// Checks the site, uploads dist/ over SFTP and tests the live address.
// "npm run deploy" publishes a trial that asks search engines to stay away. "-- --public" is the real release.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline/promises';

const MANIFEST = '.htdeployed'; // Apache does not serve files that start with .ht
const siteUrl = process.env.SITE_URL ?? 'https://suchowiecki.pl';
const isPublic = process.argv.includes('--public');

function stop(message) {
  console.error(message);
  process.exit(1);
}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

if (existsSync('.env')) process.loadEnvFile('.env');
const { SFTP_HOST: host, SFTP_PORT: port = '22', SFTP_USER: user, SFTP_DIR: dir } = process.env;
if (!host || !user || !dir) stop('Fill in SFTP_HOST, SFTP_USER and SFTP_DIR in .env first.');
if (git('status', '--porcelain')) stop('Commit your changes first, so the release has a commit.');
if (isPublic && git('branch', '--show-current') !== 'main') stop('Release from the main branch.');
const commit = git('rev-parse', 'HEAD');

const work = mkdtempSync(join(tmpdir(), 'deploy-'));
/** Runs sftp commands. A failing command stops the run, unless it starts with "-". */
function sftp(commands) {
  const batch = join(work, 'batch');
  writeFileSync(batch, `${commands.join('\n')}\n`);
  // BatchMode comes first, because -b would turn password sign-in off.
  const options = ['BatchMode=no', 'StrictHostKeyChecking=yes', 'NumberOfPasswordPrompts=1'];
  const { status, stdout } = spawnSync(
    'sftp',
    [...options.flatMap((option) => ['-o', option]), '-P', port, '-b', batch, `${user}@${host}`],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      env: {
        ...process.env,
        SFTP_USER: user,
        SSH_ASKPASS: resolve('scripts/askpass.sh'),
        SSH_ASKPASS_REQUIRE: 'force',
      },
    },
  );
  if (status !== 0) stop('SFTP failed, see the message above. README describes the first setup.');
  return stdout;
}

// The site shows this run, so the site is built once more after the checks pass.
const record = join(work, 'run.json');
const env = {
  ...process.env,
  SITE_COMMIT: commit,
  PUBLIC_RELEASE: String(isPublic),
  RUN_RECORD: record,
};
for (const script of ['record-run', 'build', 'check:dist']) {
  const { status } = spawnSync('npm', ['run', script], { stdio: 'inherit', env });
  if (status !== 0) stop('A check failed, so nothing was uploaded.');
}
const { tests } = JSON.parse(readFileSync(record, 'utf8'));

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative('dist', join(entry.parentPath, entry.name)).split(sep).join('/'));
const quote = (path) => `"${path.replace(/["\\]/g, '\\$&')}"`;
const remote = (path) => quote(posix.join(dir, path));

const oldManifest = join(work, 'old');
console.log(`\nNow in ${dir} on ${host}:`);
console.log(sftp([`ls -la ${quote(dir)}`, `-get ${remote(MANIFEST)} ${quote(oldManifest)}`]));
const uploadedBefore = existsSync(oldManifest)
  ? readFileSync(oldManifest, 'utf8').split('\n').filter(Boolean)
  : [];
const stale = uploadedBefore.filter((file) => !files.includes(file));

const kind = isPublic ? 'PUBLIC RELEASE, open to search engines' : 'trial with noindex';
console.log(`${kind}: ${files.length} files from ${commit.slice(0, 7)} to ${siteUrl}`);
if (stale.length > 0) console.log(`Files from the last upload to remove: ${stale.join(', ')}`);
const prompt = createInterface({ input: process.stdin, output: process.stdout });
const answer = await prompt.question('Type "publish" to go on: ');
prompt.close();
if (answer.trim() !== 'publish') stop('Nothing was uploaded.');

// Pages go last, so a visitor never gets a page whose files are not there yet.
const rank = (file) => (file.startsWith('_astro/') ? 0 : file === 'index.html' ? 2 : 1);
const ordered = files.toSorted((a, b) => rank(a) - rank(b));
const foldersOf = (paths) => [
  ...new Set(
    paths.flatMap((path) => {
      const parts = path.split('/').slice(0, -1);
      return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
    }),
  ),
];
const folders = foldersOf(files);
const oldFolders = foldersOf(stale)
  .filter((folder) => !folders.includes(folder))
  .toSorted((a, b) => b.length - a.length);
// The list names old and new files until the end, so a broken upload can be repeated safely.
const list = join(work, 'list');
writeFileSync(list, [...files, ...stale].join('\n'));
const finalList = join(work, 'final');
writeFileSync(finalList, files.join('\n'));
sftp([
  ...folders.map((folder) => `-mkdir ${remote(folder)}`),
  `put ${quote(list)} ${remote(MANIFEST)}`,
  // sftp copies the local file mode, and Apache answers 403 when it cannot read .htaccess.
  ...ordered.flatMap((file) => [
    `put ${quote(`dist/${file}`)} ${remote(file)}`,
    `chmod 644 ${remote(file)}`,
  ]),
  ...stale.map((file) => `-rm ${remote(file)}`),
  // An empty folder would answer 403 instead of 404. Folders that still hold files stay.
  ...oldFolders.map((folder) => `-rmdir ${remote(folder)}`),
  `put ${quote(finalList)} ${remote(MANIFEST)}`,
]);
console.log('Uploaded. Testing the live site.');

const get = (url) =>
  fetch(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(15_000) });
const problems = [];
async function check(name, test) {
  try {
    if (!(await test())) problems.push(name);
  } catch (error) {
    problems.push(`${name} (${error.cause?.code ?? error.message})`);
  }
}
await check('version.json does not show this commit', async () => {
  const response = await get(`${siteUrl}/version.json`);
  return response.ok && (await response.json()).commit === commit;
});
await check('the home page fails or has the wrong search engine setting', async () => {
  const response = await get(`${siteUrl}/`);
  return response.ok && (await response.text()).includes('content="noindex') !== isPublic;
});
await check(
  'the About or Engineering page does not show the test run of this release',
  async () => {
    const texts = await Promise.all(
      ['about', 'engineering'].map(async (name) => (await get(`${siteUrl}/${name}/`)).text()),
    );
    return texts.some((text) => text.includes(`${tests} browser tests passed`));
  },
);
await check('an unknown address does not return 404', async () => {
  return (await get(`${siteUrl}/does-not-exist/`)).status === 404;
});
const { protocol, host: name } = new URL(siteUrl);
if (protocol === 'https:') {
  for (const header of ['strict-transport-security', 'content-security-policy']) {
    await check(`the home page has no ${header} header`, async () => {
      return (await get(`${siteUrl}/`)).headers.has(header);
    });
  }
  for (const start of [`http://${name}/about/`, `https://www.${name}/about/`]) {
    await check(`${start} does not redirect to ${siteUrl}/about/`, async () => {
      const response = await get(start);
      return response.status === 301 && response.headers.get('location') === `${siteUrl}/about/`;
    });
  }
}
if (problems.length > 0) {
  stop(`The files are on the server, but:\n${problems.map((text) => `- ${text}`).join('\n')}`);
}
console.log(`${siteUrl} works and shows ${commit.slice(0, 7)}.`);
