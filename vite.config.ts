import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const pkg = JSON.parse(
  fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')
) as { version: string };

const NON_RUNTIME_ASSET_FILES = new Set(['metadata.json', 'README.md']);

/**
 * Strips non-runtime generator metadata and READMEs from `dist/assets/`
 * after Vite copies `public/`, keeping source folders untouched for asset pipelines.
 */
function stripNonRuntimeAssetsPlugin(): Plugin {
  let outDir = 'dist';

  function pruneDir(dirPath: string): void {
    if (!fs.existsSync(dirPath)) return;
    for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        pruneDir(fullPath);
      } else if (NON_RUNTIME_ASSET_FILES.has(entry.name)) {
        fs.rmSync(fullPath, { force: true });
      }
    }
  }

  return {
    name: 'strip-non-runtime-assets',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      pruneDir(path.resolve(outDir, 'assets'));
    }
  };
}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  plugins: [react(), stripNonRuntimeAssetsPlugin()],
  server: {
    port: 3000,
    open: false
  }
});
