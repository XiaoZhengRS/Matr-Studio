# Optional. The checked-in, standalone UI files are already embedded by Cargo.
param([string]$Compiler='esbuild.exe')
$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    & $Compiler src/web/main.tsx --bundle --platform=browser --target=es2022 --jsx-factory=MatrUI.createElement --jsx-fragment=MatrUI.Fragment --charset=utf8 --external:./manrope.woff2 --outfile=ui/app.js
    if ($LASTEXITCODE -ne 0) { throw '构建界面资源失败' }
} finally {
    Pop-Location
}
