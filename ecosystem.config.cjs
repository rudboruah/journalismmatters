/**
 * PM2 process file for Journalism Matters FastAPI.
 * Port must match journalismmatters.boruah.com.conf ProxyPass (default 3014).
 *
 *   pm2 start ecosystem.config.cjs
 *   pm2 save
 */
const path = require('path')

const root = __dirname
const apiDir = path.join(root, 'app', 'api')
const python = path.join(apiDir, 'venv', 'bin', 'python')
const port = process.env.PORT || '3014'

module.exports = {
  apps: [
    {
      name: 'journalismmatters-api',
      cwd: apiDir,
      script: python,
      args: `-m uvicorn app.main:app --host 127.0.0.1 --port ${port}`,
      interpreter: 'none',
      instances: 1,
      autorestart: true,
      max_restarts: 20,
      min_uptime: '5s',
      env: {
        ENV: 'production',
        PORT: port,
      },
    },
  ],
}
