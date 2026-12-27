# Build a per-user Windows installer from the matching release executable.
[CmdletBinding()]
param(
    [string]$Compiler = $env:MAKENSIS,
    [string]$OutputDirectory = 'dist'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    if (-not $Compiler) {
        $paths = @(
            "$env:LOCALAPPDATA\tauri\NSIS\makensis.exe"
            "${env:ProgramFiles(x86)}\NSIS\makensis.exe"
            "$env:ProgramFiles\NSIS\makensis.exe"
        )
        $Compiler = $paths | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
        if (-not $Compiler) {
            $Compiler = (Get-Command makensis.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
        }
    }
    if (-not $Compiler) { throw 'NSIS 3 is required. Pass -Compiler with the full path of makensis.exe.' }

    $manifest = Get-Content -LiteralPath 'Cargo.toml' -Encoding UTF8 -Raw
    $package = [regex]::Match($manifest, '(?ms)^\[package\]\s*(.*?)(?=^\[|\z)').Groups[1].Value
    $version = [regex]::Match($package, '(?m)^version\s*=\s*"(\d+\.\d+\.\d+)"').Groups[1].Value
    if (-not $version) { throw 'Expected a numeric major.minor.patch version in Cargo.toml.' }
    $client = Get-Item -LiteralPath 'dist\Matr Studio.exe'
    if ($client.VersionInfo.ProductVersion -ne $version) {
        throw "Run scripts\package.ps1 first. Cargo version $version differs from executable version $($client.VersionInfo.ProductVersion)."
    }
    $icon = Get-ChildItem -Path 'target\release\build\matr-studio-*\out\matr.ico' -File |
        Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
    if (-not $icon) { throw 'Run scripts\package.ps1 to generate the Windows icon.' }

    $licenses = @(Get-ChildItem -LiteralPath 'ui\licenses' -File | Sort-Object Name)
    if ($licenses.Count -eq 0) { throw 'Missing third-party notices in ui\licenses.' }
    $licenses += @(Get-ChildItem -LiteralPath $root -File -Filter 'LICENSE*')
    $notices = foreach ($license in $licenses) {
        $license.Name
        ('-' * 60)
        (Get-Content -LiteralPath $license.FullName -Encoding UTF8 -Raw).Trim()
        ''
    }
    $destination = New-Item -ItemType Directory -Path $OutputDirectory -Force
    $setup = Join-Path $destination.FullName "Matr-Studio-$version-x64-setup.exe"
    $noticeFile = Join-Path $icon.DirectoryName 'ThirdPartyNotices.txt'
    Set-Content -LiteralPath $noticeFile -Encoding UTF8 -Value $notices
    $parameters = @(
        '/INPUTCHARSET', 'UTF8', '/V3', '/WX',
        "/DVERSION=$version", "/DCLIENT=$($client.FullName)", "/DICON_PATH=$($icon.FullName)",
        "/DNOTICES=$noticeFile", "/DSETUP=$setup",
        (Join-Path $root 'installer\Studio.nsi')
    )
    & $Compiler @parameters
    if ($LASTEXITCODE -ne 0) { throw "NSIS failed with code $LASTEXITCODE." }
    Get-Item -LiteralPath $setup
} finally {
    Pop-Location
}
