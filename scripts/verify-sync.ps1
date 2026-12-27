# Read-only release check. No credentials or Git client are needed on end-user PCs.
[CmdletBinding()]
param([ValidateRange(0,1800)][int]$WaitSeconds=0)
$ErrorActionPreference='Stop'
$branches=@('refs/heads/main','refs/heads/updates')
function Get-StudioRefs([string]$Url) {
    $lines = & git ls-remote --heads $Url @branches
    if ($LASTEXITCODE -ne 0) { throw "Cannot read $Url" }
    $result=@{}
    foreach($line in $lines) {
        $sha,$ref = $line -split "\s+",2
        if ($ref -in $branches) { $result[$ref]=$sha }
    }
    return $result
}
$deadline=[DateTime]::UtcNow.AddSeconds($WaitSeconds)
do {
    $source=Get-StudioRefs 'https://code.matrcloud.com/matrix-cloud-create/matr-studio.git'
    $mirror=Get-StudioRefs 'https://github.com/XiaoZhengRS/Matr-Studio.git'
    $pending=@($branches | Where-Object { !$source[$_] -or $source[$_] -ne $mirror[$_] })
    if (!$pending.Count) {
        foreach($ref in $branches){Write-Output "$ref $($source[$ref])"}
        return
    }
    if ([DateTime]::UtcNow -ge $deadline) {
        throw "Mirror out of sync for $($pending -join ', '). Check GitLab repository mirror status before distributing the installer."
    }
    Start-Sleep -Seconds 10
} while ($true)
