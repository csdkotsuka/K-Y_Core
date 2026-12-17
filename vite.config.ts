import { execSync } from 'node:child_process'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const APP_BUILD_ID = new Date().toISOString()

function readGitChangelog() {
  try {
    const raw = execSync('git log -n 100 --pretty=format:"%h%x1f%cs%x1f%s"', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    if (!raw) return []
    return raw
      .split('\n')
      .map((line) => {
        const [sha = '', date = '', summary = ''] = line.split('\x1f')
        return { sha: sha.trim(), date: date.trim(), summary: summary.trim() }
      })
      .filter((item) => item.date && item.summary)
  } catch {
    return []
  }
}

function versionJsonPlugin(): Plugin {
  const payload = JSON.stringify({ buildId: APP_BUILD_ID })
  return {
    name: 'ky-core-version-json',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(payload)
      })
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: payload,
      })
    },
  }
}

function changelogJsonPlugin(): Plugin {
  const payload = JSON.stringify({
    source: 'build',
    items: readGitChangelog(),
  })
  return {
    name: 'ky-core-changelog-json',
    configureServer(server) {
      server.middlewares.use('/changelog.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(payload)
      })
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'changelog.json',
        source: payload,
      })
    },
  }
}

export default defineConfig({
  define: {
    __APP_BUILD_ID__: JSON.stringify(APP_BUILD_ID),
  },
  plugins: [react(), tailwindcss(), versionJsonPlugin(), changelogJsonPlugin()],
})
