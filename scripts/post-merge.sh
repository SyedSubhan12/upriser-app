#!/bin/bash
set -e

echo "[post-merge] Installing backend dependencies..."
cd backend_extracted/backend
npm install --legacy-peer-deps
cd ../..

echo "[post-merge] Installing frontend dependencies..."
cd examsvalley
npm install --legacy-peer-deps
cd ..

echo "[post-merge] Done."
