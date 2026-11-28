// Einstellungen für Vite (den Entwicklungs-Server) und Vitest (die Tests).
// base: './' sorgt dafür, dass das Spiel auch in einem Unterordner läuft,
// z.B. auf GitHub Pages unter https://name.github.io/gildenmanager/
// test.exclude: Arbeitskopien von Agenten (.claude/) nicht mittesten, sonst laufen alle Tests mehrfach.
import { defineConfig, configDefaults } from 'vitest/config';

export default defineConfig({
  base: './',
  test: {
    exclude: [...configDefaults.exclude, '.claude/**'],
  },
});
