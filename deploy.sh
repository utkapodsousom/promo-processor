#!/bin/bash

# Remote server info
REMOTE_USER=root
REMOTE_HOST=195.133.93.221
REMOTE_APP_DIR=/opt/procleaner9000
SERVICE_NAME=procleaner9000

# Local build (optional)
echo "Starting deployment..."

# Upload everything except git and dev files
rsync -avz --exclude-from='.rsyncignore' ./ $REMOTE_USER@$REMOTE_HOST:$REMOTE_APP_DIR

# SSH into server to finalize
ssh $REMOTE_USER@$REMOTE_HOST << 'EOF'
    set -e
    echo "Setting permissions..."

    cd /opt/procleaner9000

    # Ensure uploads and outputs dirs exist
    mkdir -p uploads outputs

    # Set ownership and permissions (replace www-data with actual user if needed)
    chown -R www-data:www-data uploads outputs
    chmod -R 755 uploads outputs

    echo "📦 Installing dependencies..."
    npm install --production

    # Copy static frontend files to /var/www/html
    echo "🌐 Updating frontend files..."
    sudo cp -r public/* /var/www/html

    # Restart the systemd service
    echo "🔁 Restarting Node.js service..."
    sudo systemctl daemon-reload
    sudo systemctl restart procleaner9000

    # Optionally clear logs
    > /opt/procleaner9000/logs/app.log

  # Restart the Node service
  echo "Restarting service..."
  sudo systemctl restart procleaner9000

  echo "Deployment complete!"
EOF
