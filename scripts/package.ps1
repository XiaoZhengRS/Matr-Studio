$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    cargo test --release --locked
    if ($LASTEXITCODE -ne 0) { throw 'Cargo tests failed' }
    cargo build --release --locked
    if ($LASTEXITCODE -ne 0) { throw 'Rust build failed' }
    New-Item -ItemType Directory -Path 'dist' -Force | Out-Null
    Copy-Item -LiteralPath 'target/release/matr-studio.exe' -Destination 'dist/Matr Studio.exe'
    Get-Item -LiteralPath 'dist/Matr Studio.exe'
} finally {
    Pop-Location
}
