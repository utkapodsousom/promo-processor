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
    cd /opt/procleaner9000
    sudo chmod +x deploy-remote.sh
    ./deploy-remote.sh
EOF
