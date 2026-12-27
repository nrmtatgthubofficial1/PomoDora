@echo off
title PomoDora Desktop Launcher — by NRMT
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Launch-Desktop.ps1"
