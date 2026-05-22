#!/bin/bash
set -e

PORT=5000

echo "Starting localtunnel on port $PORT..."
TUNNEL_LOG=$(mktemp)
npx localtunnel --port $PORT > "$TUNNEL_LOG" 2>&1 &
LT_PID=$!

# Wait for tunnel URL
for i in $(seq 1 20); do
  TUNNEL_URL=$(grep -oP 'your url is: \K\S+' "$TUNNEL_LOG" 2>/dev/null || true)
  if [ -n "$TUNNEL_URL" ]; then
    break
  fi
  sleep 1
done

if [ -z "$TUNNEL_URL" ]; then
  echo "⚠ localtunnel did not start in time, falling back to LAN mode"
  exec npx expo start --web --port $PORT
fi

TUNNEL_HOST=$(echo "$TUNNEL_URL" | sed 's|https://||')
echo "✓ Tunnel ready: $TUNNEL_URL"
echo "  Expo Go QR will point to: exp://$TUNNEL_HOST"

REACT_NATIVE_PACKAGER_HOSTNAME=$TUNNEL_HOST npx expo start --web --port $PORT

# Cleanup on exit
trap "kill $LT_PID 2>/dev/null; rm -f $TUNNEL_LOG" EXIT
