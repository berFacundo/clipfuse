$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$Url = "https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$BinariesDir = Join-Path $RepoRoot "src-tauri\binaries"
$TargetFfmpeg = Join-Path $BinariesDir "ffmpeg-x86_64-pc-windows-msvc.exe"
$TargetFfprobe = Join-Path $BinariesDir "ffprobe-x86_64-pc-windows-msvc.exe"

if (-not (Test-Path $BinariesDir)) {
    New-Item -ItemType Directory -Path $BinariesDir -Force | Out-Null
}

$TempDir = Join-Path $env:TEMP ("clipfuse-ffmpeg-" + [Guid]::NewGuid().ToString("N"))
$ZipPath = Join-Path $TempDir "ffmpeg-release-essentials.zip"
$ExtractDir = Join-Path $TempDir "extracted"

New-Item -ItemType Directory -Path $TempDir -Force | Out-Null

try {
    Write-Host "Downloading FFmpeg essentials from $Url ..."
    $curl = Get-Command curl.exe -ErrorAction SilentlyContinue
    if ($curl) {
        & $curl.Source -fL --retry 3 --output $ZipPath $Url
        if ($LASTEXITCODE -ne 0) {
            throw "curl.exe failed with exit code $LASTEXITCODE"
        }
    } else {
        Invoke-WebRequest -Uri $Url -OutFile $ZipPath -UseBasicParsing
    }

    if (-not (Test-Path $ZipPath) -or (Get-Item $ZipPath).Length -eq 0) {
        throw "Downloaded zip file is missing or empty: $ZipPath"
    }

    Write-Host "Extracting archive to $ExtractDir ..."
    Expand-Archive -Path $ZipPath -DestinationPath $ExtractDir -Force

    $FfmpegFound = Get-ChildItem -Path $ExtractDir -Filter "ffmpeg.exe" -Recurse | Select-Object -First 1
    $FfprobeFound = Get-ChildItem -Path $ExtractDir -Filter "ffprobe.exe" -Recurse | Select-Object -First 1

    if (-not $FfmpegFound) {
        throw "ffmpeg.exe was not found inside the downloaded archive."
    }
    if (-not $FfprobeFound) {
        throw "ffprobe.exe was not found inside the downloaded archive."
    }

    Write-Host "Moving sidecars into $BinariesDir ..."
    Move-Item -Path $FfmpegFound.FullName -Destination $TargetFfmpeg -Force
    Move-Item -Path $FfprobeFound.FullName -Destination $TargetFfprobe -Force
}
finally {
    if (Test-Path $TempDir) {
        Write-Host "Cleaning up temporary files ..."
        Remove-Item -Path $TempDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "Verifying sidecar binaries ..."
$ffmpegOutput = & $TargetFfmpeg -version
if ($LASTEXITCODE -ne 0) {
    throw "ffmpeg verification failed with exit code $LASTEXITCODE"
}
$ffprobeOutput = & $TargetFfprobe -version
if ($LASTEXITCODE -ne 0) {
    throw "ffprobe verification failed with exit code $LASTEXITCODE"
}

Write-Host "OK: $($ffmpegOutput | Select-Object -First 1)"
Write-Host "OK: $($ffprobeOutput | Select-Object -First 1)"
