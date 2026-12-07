// ============================================================
// ITCH-ZIP – packt den Ordner dist/ in release/server-first-<Version>-web.zip (für itch.io, Version aus package.json).
// index.html liegt direkt im Wurzelverzeichnis der ZIP. Aufruf: npm run itch (baut vorher).
// Braucht das Programm "zip" (Linux/macOS; unter Windows: Git Bash oder WSL).
// ============================================================
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const version = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version;
const zipFile = resolve(root, 'release', 'server-first-' + version + '-web.zip');

if (!existsSync(resolve(dist, 'index.html'))) {
  console.error('dist/index.html fehlt – erst "npm run build" ausführen.');
  process.exit(1);
}
mkdirSync(resolve(root, 'release'), { recursive: true });
rmSync(zipFile, { force: true });
// "-r" = Unterordner mitnehmen, "-q" = leise; im Ordner dist ausführen, damit keine Ordnerebene entsteht
execFileSync('zip', ['-r', '-q', zipFile, '.'], { cwd: dist, stdio: 'inherit' });
console.log('Fertig: ' + zipFile);
