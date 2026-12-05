$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    $web = Join-Path $PSScriptRoot 'web'
    $icon = Join-Path $web 'icon.ico'
    python -m PyInstaller --noconfirm --clean --onefile --console --name Yadara-Windows-x64 `
        --icon $icon --add-data "${web}:web" --specpath build app.py
    if ($LASTEXITCODE -ne 0) { throw 'PyInstaller failed to build Yadara.' }
}
finally {
    Pop-Location
}
