$ErrorActionPreference = "Stop"
$CdnBase = "https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev/download"
$InstallDir = Join-Path $env:LOCALAPPDATA "wPokemonKids"
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null

$ExePath = Join-Path $InstallDir "wpokemon-kids-arena.exe"
Write-Host "⚡ Downloading wPokemon Kids Arena for Windows..."
Invoke-WebRequest -Uri "$CdnBase/wpokemon-kids-arena-win-x64.exe" -OutFile $ExePath

$WshShell = New-Object -ComObject WScript.Shell
$DesktopLink = Join-Path ([Environment]::GetFolderPath("Desktop")) "wPokemon Kids Arena.lnk"
$Shortcut = $WshShell.CreateShortcut($DesktopLink)
$Shortcut.TargetPath = $ExePath
$Shortcut.WorkingDirectory = $InstallDir
$Shortcut.Save()

$StartupDir = [Environment]::GetFolderPath("Startup")
$StartupLink = Join-Path $StartupDir "wPokemon Kids Arena.lnk"
Copy-Item -Force $DesktopLink $StartupLink

Write-Host "✅ Installed to $ExePath"
Write-Host "🚀 Launching wPokemon Kids Arena..."
Start-Process $ExePath
