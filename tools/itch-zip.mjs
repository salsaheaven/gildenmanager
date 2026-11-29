// ============================================================
// ITCH-ZIP – packt den Ordner dist/ in release/gildenmanager-web.zip (für itch.io).
// index.html liegt direkt im Wurzelverzeichnis der ZIP. Aufruf: npm run itch (baut vorher).
// Braucht das Programm "zip" (Linux/macOS; unter Windows: Git Bash oder WSL).
// ============================================================
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const zipFile = resolve(root, 'release', 'gildenmanager-web.zip');

if (!existsSync(resolve(dist, 'index.html'))) {
  console.error('dist/index.html fehlt – erst "npm run build" ausführen.');
  process.exit(1);
}
mkdirSync(resolve(root, 'release'), { recursive: true });
rmSync(zipFile, { force: true });
// "-r" = Unterordner mitnehmen, "-q" = leise; im Ordner dist ausführen, damit keine Ordnerebene entsteht
execFileSync('zip', ['-r', '-q', zipFile, '.'], { cwd: dist, stdio: 'inherit' });
console.log('Fertig: ' + zipFile);
