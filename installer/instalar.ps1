$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$dest = Join-Path $env:LOCALAPPDATA 'NexoApp'
$zip = Join-Path ([IO.Path]::GetTempPath()) 'nexo-electron.zip'
$hash = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'
try {
  if (Get-Process Nexo -ErrorAction SilentlyContinue) { throw 'Feche o Nexo e tente de novo.' }
  Write-Host 'Baixando (cerca de 150 MB). Pode levar alguns minutos...'
  Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip' -OutFile $zip
  if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $hash) { throw 'O download veio incompleto. Tente de novo.' }
  Write-Host 'Instalando...'
  New-Item -ItemType Directory -Force $dest | Out-Null
  Expand-Archive -Path $zip -DestinationPath $dest -Force
  Move-Item -Force (Join-Path $dest 'electron.exe') (Join-Path $dest 'Nexo.exe')
  $app = Join-Path (Join-Path $dest 'resources') 'app'
  New-Item -ItemType Directory -Force $app | Out-Null
  Copy-Item -Recurse -Force (Join-Path (Join-Path $PSScriptRoot 'app') '*') $app
  Remove-Item $zip
  $exe = Join-Path $dest 'Nexo.exe'
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Nexo.lnk'))
  $s.TargetPath = $exe
  $s.WorkingDirectory = $dest
  $s.IconLocation = Join-Path $app 'nexo.ico'
  $s.Save()
  Start-Process $exe
  Write-Host 'Pronto! O atalho Nexo esta na area de trabalho.'
} catch {
  Write-Host ''
  Write-Host ('Nao deu certo: ' + $_.Exception.Message) -ForegroundColor Red
  exit 1
}
