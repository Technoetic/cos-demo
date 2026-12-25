import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function build(root, output) {
  const raw = fs.readdirSync(path.join(root, 'src'), { recursive: true })
    .map(name => name.replaceAll('\\', '/')).sort();
  const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json')));
  const hash = createHash('sha256').update(version);
  const files = new Map();
  for (const name of raw) {
    const src = path.join(root, 'src', name);
    if (!fs.statSync(src).isFile()) continue;
    const bytes = fs.readFileSync(src);
    files.set(name, bytes);
    hash.update(JSON.stringify([name, bytes.length])).update(bytes);
  }
  const buildId = hash.digest('hex').slice(0, 16);
  // Never clean assets here. A tab may still need a previous build during a deploy or rollback.
  for (const [name, bytes] of files) {
    const html = name.endsWith('.html');
    const file = path.join(output, html ? '' : 'assets/' + buildId, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (html) {
      fs.writeFileSync(file, bytes.toString().replaceAll('__BUILD__', buildId).replaceAll('__VERSION__', version));
    } else if (!fs.existsSync(file)) fs.writeFileSync(file, bytes);
    else if (!fs.readFileSync(file).equals(bytes)) throw new Error('Immutable file mismatch: ' + name);
  }
  fs.writeFileSync(path.join(output, 'version.json'), JSON.stringify({ buildId, version }) + '\n');
  fs.writeFileSync(path.join(output, '.nojekyll'), '');
  return buildId;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('Build', build('.', 'dist'));
