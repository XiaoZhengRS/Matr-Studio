# Optional UI logic tests. The desktop build itself does not depend on Node.js.
param([string]$Compiler='esbuild.exe')
$ErrorActionPreference='Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $sources = Get-ChildItem -Path 'tests/*.test.ts' -File
    if (!$sources.Count) { throw '未找到界面测试' }
    $out = Join-Path 'target' 'view-tests'
    & $Compiler @($sources.FullName) --bundle --platform=node --format=cjs --out-extension:.js=.cjs "--outdir=$out"
    if ($LASTEXITCODE -ne 0) { throw '编译界面测试失败' }
    $files = foreach ($test in $sources) { Join-Path $out ($test.BaseName + '.cjs') }
    & node --test @files
    if ($LASTEXITCODE -ne 0) { throw '界面测试失败' }
} finally {
    Pop-Location
}
