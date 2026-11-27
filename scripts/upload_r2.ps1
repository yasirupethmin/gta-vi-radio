<#
.SYNOPSIS
  Upload extracted GTA VI Radio audio files (.opus & .m4a) to free static hosting:
  Cloudflare R2 (via wrangler or rclone) or Internet Archive (via ia CLI).

.EXAMPLES
  .\scripts\upload_r2.ps1 -Provider wrangler -Bucket gta-vi-radio -Prefix audio
  .\scripts\upload_r2.ps1 -Provider rclone -Bucket r2:gta-vi-radio -Prefix audio
  .\scripts\upload_r2.ps1 -Provider ia -Bucket gta-vi-radio-stations
#>
[CmdletBinding()]
param(
  [ValidateSet('wrangler', 'rclone', 'ia')]
  [string]$Provider = 'wrangler',

  [string]$Bucket = 'gta-vi-radio',

  [string]$Prefix = 'audio',

  [string]$SourceDir = (Join-Path $PSScriptRoot 'output_audio'),

  [switch]$ApplyCors,

  [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$CacheControl = 'public, max-age=31536000, immutable'

function Get-AudioContentType([string]$Extension) {
  switch ($Extension.ToLowerInvariant()) {
    '.opus' { return 'audio/ogg; codecs=opus' }
    '.m4a'  { return 'audio/mp4' }
    default { return 'application/octet-stream' }
  }
}

if (-not (Test-Path -Path $SourceDir -PathType Container)) {
  Write-Error "Source directory not found: $SourceDir. Run 'python scripts/extract_audio.py' first."
  exit 1
}

$AudioFiles = Get-ChildItem -Path $SourceDir -File | Where-Object {
  $_.Extension -in @('.opus', '.m4a')
} | Sort-Object Name

if ($AudioFiles.Count -eq 0) {
  Write-Warning "No .opus or .m4a files found in $SourceDir."
  exit 0
}

$NormalizedPrefix = $Prefix.Trim('/')

Write-Host "VICE CITY FM // Static Audio Uploader" -ForegroundColor Cyan
Write-Host "Provider:   $Provider"
Write-Host "Target:     $Bucket"
Write-Host "Prefix:     $(if ($NormalizedPrefix) { $NormalizedPrefix } else { '(root)' })"
Write-Host "Files:      $($AudioFiles.Count)`n"

switch ($Provider) {
  'wrangler' {
    if (-not (Get-Command wrangler -ErrorAction SilentlyContinue)) {
      Write-Error "'wrangler' CLI not found. Install via: npm install -g wrangler"
      exit 1
    }

    if ($ApplyCors) {
      $CorsFile = Join-Path $PSScriptRoot 'r2-cors.json'
      Write-Host "[cors] Applying $CorsFile to R2 bucket '$Bucket'..."
      if ($DryRun) {
        Write-Host "  [dry-run] wrangler r2 bucket cors put $Bucket --file `"$CorsFile`""
      } else {
        & wrangler r2 bucket cors put $Bucket --file $CorsFile
      }
    }

    $Index = 0
    foreach ($File in $AudioFiles) {
      $Index++
      $Key = if ($NormalizedPrefix) { "$NormalizedPrefix/$($File.Name)" } else { $File.Name }
      $ContentType = Get-AudioContentType $File.Extension

      Write-Host "[$Index/$($AudioFiles.Count)] Uploading $Key ($ContentType)..."
      if ($DryRun) {
        Write-Host "  [dry-run] wrangler r2 object put `"$Bucket/$Key`" --file `"$($File.FullName)`" --content-type `"$ContentType`" --cache-control `"$CacheControl`" --remote"
      } else {
        & wrangler r2 object put "$Bucket/$Key" `
          --file $File.FullName `
          --content-type $ContentType `
          --cache-control $CacheControl `
          --remote
      }
    }
  }

  'rclone' {
    if (-not (Get-Command rclone -ErrorAction SilentlyContinue)) {
      Write-Error "'rclone' not found. Install from https://rclone.org/downloads/"
      exit 1
    }

    $Dest = if ($NormalizedPrefix) { "$Bucket/$NormalizedPrefix" } else { $Bucket }
    $OpusDir = Join-Path $SourceDir '*.opus'
    $M4aDir = Join-Path $SourceDir '*.m4a'

    Write-Host "[rclone] Syncing .opus files with Content-Type: audio/ogg; codecs=opus"
    $OpusArgs = @(
      'copy', $SourceDir, $Dest,
      '--include', '*.opus',
      '--header-upload', 'Content-Type: audio/ogg; codecs=opus',
      '--header-upload', "Cache-Control: $CacheControl",
      '--progress'
    )
    if ($DryRun) { $OpusArgs += '--dry-run' }
    & rclone @OpusArgs

    Write-Host "[rclone] Syncing .m4a files with Content-Type: audio/mp4"
    $M4aArgs = @(
      'copy', $SourceDir, $Dest,
      '--include', '*.m4a',
      '--header-upload', 'Content-Type: audio/mp4',
      '--header-upload', "Cache-Control: $CacheControl",
      '--progress'
    )
    if ($DryRun) { $M4aArgs += '--dry-run' }
    & rclone @M4aArgs
  }

  'ia' {
    if (-not (Get-Command ia -ErrorAction SilentlyContinue)) {
      Write-Error "'ia' CLI not found. Install via: pip install internetarchive && ia configure"
      exit 1
    }

    $FilePaths = $AudioFiles | ForEach-Object { $_.FullName }
    Write-Host "[ia] Uploading $($AudioFiles.Count) files to Archive.org item '$Bucket'..."
    if ($DryRun) {
      Write-Host "  [dry-run] ia upload $Bucket <$($AudioFiles.Count) audio files> --metadata=`"mediatype:audio`" --metadata=`"title:VICE CITY FM // GTA VI Radio`""
    } else {
      & ia upload $Bucket @FilePaths `
        --metadata="mediatype:audio" `
        --metadata="title:VICE CITY FM // GTA VI Radio" `
        --retries=3
    }
    Write-Host "`nPublic base URL will be: https://archive.org/download/$Bucket" -ForegroundColor Green
  }
}

Write-Host "`n[done] Upload step finished." -ForegroundColor Green
