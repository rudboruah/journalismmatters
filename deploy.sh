#!/bin/bash

# journalismmatters.boruah.com Deployment Script
# Usage: ./deploy.sh
# Builds the Vite SPA into /var/www/journalismmatters.boruah.com and restarts FastAPI via pm2.

set -e

echo "Starting journalismmatters.boruah.com deployment..."

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$SCRIPT_DIR"

# SPA files live in www/ next to the git clone (not inside the repo tree).
# Layout on deepsys-vm-01:
#   /var/www/journalismmatters.boruah.com/journalismmatters/  ← this repo
#   /var/www/journalismmatters.boruah.com/www/                ← DocumentRoot
WWW_ROOT="/var/www/journalismmatters.boruah.com/www"
BACKUP_DIR="/var/www/journalismmatters.boruah.com/backups"
FRONTEND_ROOT="$SCRIPT_DIR/app/frontend"
API_ROOT="$SCRIPT_DIR/app/api"
SITE_CONF="$SCRIPT_DIR/journalismmatters.boruah.com.conf"
DEFAULT_API_PORT=3014

if [ ! -f "$FRONTEND_ROOT/package.json" ]; then
  echo "Error: missing $FRONTEND_ROOT/package.json"
  exit 1
fi

if [ ! -f "$API_ROOT/requirements.txt" ]; then
  echo "Error: missing $API_ROOT/requirements.txt"
  exit 1
fi

echo "Pulling latest changes from git..."
git pull

echo "Installing frontend dependencies..."
npm install --prefix "$FRONTEND_ROOT"

echo "Building frontend..."
npm run build --prefix "$FRONTEND_ROOT"

if [ ! -d "$FRONTEND_ROOT/dist" ]; then
  echo "Build failed: dist directory not found"
  exit 1
fi

echo "Preparing Python API venv..."
if [ ! -x "$API_ROOT/venv/bin/python" ]; then
  python3 -m venv "$API_ROOT/venv"
fi
"$API_ROOT/venv/bin/pip" install -q -r "$API_ROOT/requirements.txt"

# Resolve API port from repo .env (must match Apache ProxyPass)
API_PORT="$DEFAULT_API_PORT"
if [ -f "$SCRIPT_DIR/.env" ] && grep -qE '^PORT=' "$SCRIPT_DIR/.env"; then
  API_PORT=$(grep -E '^PORT=' "$SCRIPT_DIR/.env" | tail -1 | cut -d= -f2 | tr -d '\r' | tr -d ' ')
fi
export PORT="$API_PORT"

if [ ! -d "$WWW_ROOT" ]; then
  echo "Creating $WWW_ROOT..."
  sudo mkdir -p "$WWW_ROOT"
fi

if [ -d "$WWW_ROOT" ] && [ "$(ls -A "$WWW_ROOT" 2>/dev/null)" ]; then
  echo "Creating backup..."
  BACKUP_NAME="backup-$(date +%Y%m%d-%H%M%S)"
  sudo mkdir -p "$BACKUP_DIR/$BACKUP_NAME"
  sudo cp -r "$WWW_ROOT"/* "$BACKUP_DIR/$BACKUP_NAME/" 2>/dev/null || true
  echo "Backup created at $BACKUP_DIR/$BACKUP_NAME"
fi

echo "Copying SPA to $WWW_ROOT..."
sudo rm -rf "$WWW_ROOT"/*
sudo cp -r "$FRONTEND_ROOT/dist"/* "$WWW_ROOT/"

echo "Setting permissions..."
sudo chown -R www-data:www-data "$WWW_ROOT"
sudo chmod -R 755 "$WWW_ROOT"

echo "Updating Apache site config..."
if [ -f "$SITE_CONF" ]; then
  sudo cp "$SITE_CONF" /etc/apache2/sites-available/journalismmatters.boruah.com.conf
  sudo a2enmod rewrite proxy proxy_http headers ssl >/dev/null
  sudo a2ensite journalismmatters.boruah.com.conf >/dev/null || true
else
  echo "Warning: $SITE_CONF not found; skipping Apache conf copy"
fi

echo "Restarting FastAPI (pm2 journalismmatters-api on :$API_PORT)..."
if command -v pm2 >/dev/null 2>&1; then
  if pm2 list 2>/dev/null | grep -q "journalismmatters-api"; then
    pm2 delete journalismmatters-api 2>/dev/null || true
  fi
  PORT="$API_PORT" pm2 start "$SCRIPT_DIR/ecosystem.config.cjs"
  pm2 save
else
  echo "Warning: pm2 not found. Start API manually, e.g.:"
  echo "  cd $API_ROOT && ./venv/bin/uvicorn app.main:app --host 127.0.0.1 --port $API_PORT"
fi

echo "Seeding desk users / schema (safe upsert)..."
(cd "$API_ROOT" && ./venv/bin/python seed.py) || echo "Warning: seed failed (check .env and DB path)"

echo "Testing Apache configuration..."
if sudo apache2ctl configtest > /dev/null 2>&1; then
  echo "Apache configuration is valid"
else
  echo "Apache configuration test failed. Check manually:"
  sudo apache2ctl configtest || true
fi

echo "Reloading Apache..."
sudo systemctl reload apache2 || sudo service apache2 reload

sleep 2

echo "Checking local API health on 127.0.0.1:${API_PORT}..."
if curl -sf "http://127.0.0.1:${API_PORT}/api/health" >/dev/null; then
  echo "OK: /api/health responds locally."
else
  echo "WARNING: curl http://127.0.0.1:${API_PORT}/api/health failed."
  echo "  Ensure .env PORT=$API_PORT matches Apache ProxyPass."
  pm2 logs journalismmatters-api --lines 30 --nostream 2>/dev/null || true
fi

echo "Testing public site..."
if curl -f -s -o /dev/null -w "%{http_code}" "https://journalismmatters.boruah.com" | grep -q "200\|301\|302"; then
  echo "Deployment successful: site is responding."
else
  echo "Site may not be responding yet (DNS/SSL?). Check manually."
fi

echo ""
echo "Deployment complete."
echo "Useful:"
echo "  pm2 logs journalismmatters-api"
echo "  pm2 status"
echo "  curl -s http://127.0.0.1:${API_PORT}/api/health"
echo "  curl -I https://journalismmatters.boruah.com"
echo "  sudo tail -f /var/log/apache2/journalismmatters_boruah_error.log"
echo "  ls -la $BACKUP_DIR"
