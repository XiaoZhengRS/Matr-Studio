# Build the optional Windows x64 CPU speech pack next to Matr Studio.
# Uses only pinned files. Nothing is installed into the OS or system Python.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$ClientDirectory,
    [string]$CacheDirectory = (Join-Path $PSScriptRoot '..\target\speech-downloads')
)
$ErrorActionPreference = 'Stop'
$cache = (New-Item -ItemType Directory -Path $CacheDirectory -Force).FullName
$parent = (New-Item -ItemType Directory -Path $ClientDirectory -Force).FullName
$pack = Join-Path $parent 'speech-pack'
if (Test-Path -LiteralPath $pack) { throw "Use an empty destination. Already present: $pack" }
function Get-SpeechArtifact([string]$Name, [string]$Sha, [string]$Url) {
    $path = Join-Path $cache $Name
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) {
        $temp = Join-Path $cache ([guid]::NewGuid().ToString('N') + '.part')
        try {
            & curl.exe --fail --silent --show-error --location --retry 3 --max-time 900 --proto '=https' --output $temp $Url
            if ($LASTEXITCODE -or (Get-FileHash -LiteralPath $temp).Hash -ne $Sha) { throw "Download or SHA-256 check failed: $Name" }
            Move-Item -LiteralPath $temp -Destination $path
        } finally {
            if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp }
        }
    } elseif ((Get-FileHash -LiteralPath $path).Hash -ne $Sha) {
        throw "Incorrect cached file: $Name"
    }
    return $path
}
function Get-SpeechWheel([string]$Package, [string]$Version, [string]$Tag, [string]$Sha) {
    $name = $Package.Replace('-','_') + "-$Version-$Tag-win_amd64.whl"
    $url = ''
    if (!(Test-Path -LiteralPath (Join-Path $cache $name) -PathType Leaf)) {
        $meta = Invoke-RestMethod -Uri "https://pypi.org/pypi/$Package/$Version/json" -TimeoutSec 60
        $wheel = $meta.urls | Where-Object { $_.filename -eq $name -and $_.digests.sha256 -eq $Sha } | Select-Object -First 1
        if (!$wheel -or ([uri]$wheel.url).Host -ne 'files.pythonhosted.org') { throw "Pinned wheel unavailable: $name" }
        $url = $wheel.url
    }
    Get-SpeechArtifact $name $Sha $url
}
$repo = 'https://github.com/k2-fsa/sherpa-onnx/releases/download'
$sense = 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17'
$python = Get-SpeechArtifact 'python.zip' '009D6BF7E3B2DDCA3D784FA09F90FE54336D5B60F0E0F305C37F400BF83CFD3B' 'https://www.python.org/ftp/python/3.11.9/python-3.11.9-embed-amd64.zip'
$asr = Get-SpeechArtifact 'asr.tar.bz2' '7D1EFA2138A65B0B488DF37F8B89E3D91A60676E416F515B952358D83DFD347E' "$repo/asr-models/$sense.tar.bz2"
$vad = Get-SpeechArtifact 'silero_vad.onnx' '9E2449E1087496D8D4CABA907F23E0BD3F78D91FA552479BB9C23AC09CBB1FD6' "$repo/asr-models/silero_vad.onnx"
$speaker = Get-SpeechArtifact 'speaker.onnx' 'E6AF4D4C444F3DAB01D991BB9B7D5AF98EB979E329F6C8880A19D5553561ED25' "$repo/speaker-recongition-models/3dspeaker_speech_campplus_sv_zh-cn_16k-common.onnx"
$packages = @(
    $python
    Get-SpeechWheel 'numpy' '1.26.4' 'cp311-cp311' 'CD25BCECC4974D09257FFCD1F098EE778F7834C3AD767FE5DB785BE9A4AA9CB2'
    Get-SpeechWheel 'sherpa-onnx-core' '2.0.4' 'py3-none' 'C4AE7A06BEDC35B52F1278C2DBDDD5D33758AE0573A11357BCF87577C8502574'
    Get-SpeechWheel 'sherpa-onnx' '2.0.4' 'cp311-cp311' '1C2299520CE51C73F6E3A3911837645DD43FD66CB2E13DBB2D4E4F90248861F4'
)
$stage = (New-Item -ItemType Directory -Path (Join-Path $parent ('speech-build-' + [guid]::NewGuid().ToString('N')))).FullName
foreach ($package in $packages) {
    & tar.exe xf $package -C $stage
    if ($LASTEXITCODE) { throw "Failed to unpack $package" }
}
& tar.exe xf $asr -C $stage --strip-components 1 "$sense/tokens.txt" "$sense/model.int8.onnx" "$sense/LICENSE"
if ($LASTEXITCODE) { throw 'Failed to unpack speech model.' }
Copy-Item -LiteralPath $vad,$speaker -Destination $stage
& (Join-Path $stage 'python.exe') -I -B -c 'import numpy, sherpa_onnx'
if ($LASTEXITCODE) { throw 'Unable to load speech runtime.' }
Rename-Item -LiteralPath $stage -NewName 'speech-pack'
Get-Item -LiteralPath $pack
