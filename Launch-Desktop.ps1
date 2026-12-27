param(
  [int]$Port = 4173
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

# Build production bundle if missing
if (-not (Test-Path (Join-Path $Root 'dist\index.html'))) {
  Write-Host 'Building PomoDora production bundle...' -ForegroundColor Cyan
  npm.cmd run build
}

# Start server if port is not already listening
$listening = $false
try {
  $res = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/health" -TimeoutSec 1
  if ($res.ok) { $listening = $true }
} catch {}

if (-not $listening) {
  Write-Host "Starting PomoDora Sync Server on port $Port..." -ForegroundColor Yellow
  Start-Process -FilePath "node" -ArgumentList "server/index.mjs" -WorkingDirectory $Root -WindowStyle Minimized
  Start-Sleep -Seconds 2
}

$url = "http://localhost:$Port"

# Prefer Edge or Chrome frameless --app mode for a native desktop app window
$browsers = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "${env:LOCALAPPDATA}\Google\Chrome\Application\chrome.exe"
)

$exe = $browsers | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($exe) {
  Start-Process -FilePath $exe -ArgumentList "--app=$url", "--window-size=1360,820"
  Write-Host "Launched PomoDora desktop window at $url (Developed by NRMT)" -ForegroundColor Green
} else {
  Start-Process $url
}

# Print LAN URL so user can connect phone/laptop immediately
try {
  $info = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/api/info" -TimeoutSec 2
  Write-Host ""
  Write-Host "Connect mobile / second PC (or scan QR inside the Sync Hub):" -ForegroundColor Cyan
  foreach ($u in $info.urls) {
    Write-Host "  $u" -ForegroundColor White
  }
} catch {}
