@echo off
title ClairSolde - Pilotage bancaire 100%% local
echo === ClairSolde - Lancement local (100%% hors-ligne) ===
if not exist "node_modules" (
  echo Installation initiale des dependances...
  call npm install
)
call npm run sync-assets
echo Demarrage sur http://localhost:5173 ...
call npm run dev -- --open
pause
