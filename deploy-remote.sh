#!/bin/bash

set -e

APP_NAME="procleaner9000"
APP_DIR="/opt/$APP_NAME"
FRONTEND_DIR="/var/www/html"
SERVICE_NAME="$APP_NAME.service"

echo "🚀 Starting deployment..."

# Ensure target directories exist
sudo mkdir -p $APP_DIR/logs $APP_DIR/uploads $APP_DIR/outputs $APP_DIR/extracted 
sudo chown -R www-data:www-data $APP_DIR/uploads $APP_DIR/outputs $APP_DIR/extracted 
sudo chmod -R 755 uploads outputs extracted

# Install or update dependencies
echo "📦 Installing dependencies..."
cd $APP_DIR
npm install

# Copy static frontend files to /var/www/html
echo "🌐 Updating frontend files..."
sudo cp -r $APP_DIR/public/* $FRONTEND_DIR/

# Restart the systemd service
echo "🔁 Restarting Node.js service..."
sudo systemctl daemon-reload
sudo systemctl restart $SERVICE_NAME

# Optionally clear logs
> $APP_DIR/logs/app.log

echo "✅ Deployment complete!"
echo "🌍 Visit your app at: http://195.133.93.221/"
