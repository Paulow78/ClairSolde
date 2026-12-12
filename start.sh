#!/usr/bin/env bash
set -e
echo "=== ClairSolde — Lancement local (100% hors-ligne) ==="
if [ ! -d "node_modules" ]; then
  echo "Installation initiale des dépendances..."
  npm install
fi
npm run sync-assets
echo "Démarrage sur http://localhost:5173 ..."
npm run dev -- --open
