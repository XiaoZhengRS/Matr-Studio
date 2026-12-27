# Run only on the Windows account that holds this release's signing key.
# Initialize a new product once, BEFORE building: .\scripts\sign-update.ps1 -Init
# For a release, package first, then run .\scripts\sign-update.ps1 -Notes '...'
[CmdletBinding(DefaultParameterSetName='Release')]
param(
    [Parameter(Mandatory, ParameterSetName='Init')][switch]$Init,
    [Parameter(ParameterSetName='Release')][string]$Notes=''
)
$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    if ($Init) {
        cargo run --locked --release --example sign_release -- init
    } else {
        cargo run --locked --release --example sign_release -- sign $Notes
    }
    if ($LASTEXITCODE -ne 0) { throw 'Update signing failed. Do not publish.' }
} finally {
    Pop-Location
}
