import { execSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

/** Build stamp shown in the corners of the screen (version, build id, date). */
function gitHash(): string {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'local'
  }
}
function gitCount(): string {
  try {
    return execSync('git rev-list --count HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return '0'
  }
}
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

/** O pacote publicado só leva as imagens leves (web/): as originais pesam ~120 MB e derrubam tablet velho. */
function pruneOriginals(): Plugin {
  return {
    name: 'prune-original-assets',
    apply: 'build',
    closeBundle() {
      for (const dir of ['scenes', 'characters', 'items', 'ui', 'fx', 'layers']) {
        rmSync(new URL(`./dist/assets/${dir}`, import.meta.url), { recursive: true, force: true })
      }
    },
  }
}

// https://vite.dev/config/
// No build o jogo é servido em https://void3333.github.io/second-hand/ (GitHub Pages).
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/second-hand/' : '/',
  plugins: [react(), pruneOriginals()],
  build: { target: ['es2019', 'safari13'] },
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_HASH__: JSON.stringify(gitHash()),
    __BUILD_NUMBER__: JSON.stringify(gitCount()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    __BUILD_CHANNEL__: JSON.stringify(command === 'build' ? 'pages' : 'dev'),
  },
}))
