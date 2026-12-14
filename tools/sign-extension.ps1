<#
.SYNOPSIS
  Build clean Chrome and Firefox packages and optionally sign a Chrome CRX on Windows.

.DESCRIPTION
  Mirrors tools/sign-extension.sh. The private key never leaves this machine
  and must never be committed. Chrome or Chromium is only required for the
  final CRX signing step.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\tools\sign-extension.ps1 -InitKey
  powershell -ExecutionPolicy Bypass -File .\tools\sign-extension.ps1 -PublicKey
  powershell -ExecutionPolicy Bypass -File .\tools\sign-extension.ps1 -ZipOnly
  powershell -ExecutionPolicy Bypass -File .\tools\sign-extension.ps1
#>
[CmdletBinding()]
param(
  [switch]$InitKey,
  [switch]$PublicKey,
  [switch]$ZipOnly,
  [string]$KeyPath = "",
  [string]$ChromePath = ""
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
if (-not $KeyPath) {
  $KeyPath = Join-Path $Root "keys\jotxt-extension.pem"
}
$Dist = Join-Path $Root "dist"
$Stage = Join-Path $Dist "package"
$FirefoxStage = Join-Path $Dist "firefox-package"
$ManifestPath = Join-Path $Root "manifest.json"

function Find-OpenSSL {
  $command = Get-Command openssl.exe -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }
  $pf86 = [Environment]::GetEnvironmentVariable("ProgramFiles(x86)")
  $git86 = if ($pf86) { Join-Path $pf86 "Git\usr\bin\openssl.exe" } else { $null }
  $candidates = @(
    (Join-Path $env:ProgramFiles "Git\usr\bin\openssl.exe"),
    $git86,
    (Join-Path $env:ProgramFiles "OpenSSL-Win64\bin\openssl.exe"),
    (Join-Path $env:ProgramFiles "OpenSSL-Win32\bin\openssl.exe"),
    "C:\ProgramData\chocolatey\bin\openssl.exe"
  )
  foreach ($candidate in $candidates) {
    if ($candidate -and (Test-Path $candidate)) { return $candidate }
  }
  return $null
}

function Find-Chrome {
  if ($ChromePath) {
    if (-not (Test-Path $ChromePath)) {
      throw "Chrome was not found at: $ChromePath"
    }
    return $ChromePath
  }
  if ($env:CHROME_BIN -and (Test-Path $env:CHROME_BIN)) {
    return $env:CHROME_BIN
  }
  $command = Get-Command chrome.exe -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }
  $registryKeys = @(
    "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe",
    "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe"
  )
  foreach ($key in $registryKeys) {
    try {
      $value = (Get-Item -Path $key -ErrorAction Stop).GetValue("")
      if ($value -and (Test-Path $value)) { return $value }
    } catch {
      # Key not present; try the next location.
    }
  }
  $pf86 = [Environment]::GetEnvironmentVariable("ProgramFiles(x86)")
  $chrome86 = if ($pf86) { Join-Path $pf86 "Google\Chrome\Application\chrome.exe" } else { $null }
  $candidates = @(
    (Join-Path $env:ProgramFiles "Google\Chrome\Application\chrome.exe"),
    $chrome86,
    (Join-Path $env:LOCALAPPDATA "Google\Chrome\Application\chrome.exe")
  )
  foreach ($candidate in $candidates) {
    if ($candidate -and (Test-Path $candidate)) { return $candidate }
  }
  return $null
}

function Invoke-Native {
  param(
    [Parameter(Mandatory = $true)][string]$FilePath,
    [string[]]$Arguments
  )
  # Windows PowerShell 5.1 turns native stderr into an error record. Relax the
  # preference just for the call and discard both streams; callers inspect the
  # exit code instead.
  $previous = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $FilePath @Arguments 2>&1 | Out-Null
    return $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previous
  }
}

function Write-PublicKey {
  $openssl = Find-OpenSSL
  if (-not $openssl) {
    throw "openssl.exe not found. Install Git for Windows or OpenSSL, or copy an existing public key."
  }
  if (-not (Test-Path $KeyPath)) {
    throw "No private key at $KeyPath. Create one once with -InitKey, or pass -KeyPath."
  }
  New-Item -ItemType Directory -Path $Dist -Force | Out-Null
  $public = Join-Path $Dist "jotxt-extension-public.pem"
  $code = Invoke-Native $openssl @("rsa", "-in", $KeyPath, "-pubout", "-out", $public)
  if ($code -ne 0) {
    throw "Could not read the private key. Check the file and its permissions."
  }
  Write-Host "Public key: $public"
  return $public
}

function Copy-RuntimeFiles([string]$Target) {
  if (Test-Path $Target) { Remove-Item $Target -Recurse -Force }
  New-Item -ItemType Directory -Path (Join-Path $Target "icons") -Force | Out-Null
  $files = @(
    "background.js",
    "common.js",
    "i18n.js",
    "popup.html",
    "popup.css",
    "popup.js",
    "options.html",
    "options.css",
    "options.js",
    "LICENSE",
    "NOTICE"
  )
  foreach ($file in $files) {
    Copy-Item (Join-Path $Root $file) (Join-Path $Target $file) -Force
  }
  Copy-Item (Join-Path $Root "icons\*") (Join-Path $Target "icons") -Force
}

function Write-StageManifest([string]$Target, [string]$Browser) {
  $manifest = Get-Content $ManifestPath -Raw | ConvertFrom-Json
  if ($Browser -eq "chrome") {
    if ($manifest.PSObject.Properties.Name -contains "browser_specific_settings") {
      $manifest.PSObject.Properties.Remove("browser_specific_settings")
    }
    $manifest.background = [pscustomobject]@{ service_worker = "background.js" }
  } else {
    if ($manifest.PSObject.Properties.Name -contains "version_name") {
      $manifest.PSObject.Properties.Remove("version_name")
    }
    $manifest.background = [pscustomobject]@{ scripts = @("i18n.js", "common.js", "background.js") }
  }
  $json = $manifest | ConvertTo-Json -Depth 10
  # Write UTF-8 without BOM so both Chrome and Firefox accept manifest.json.
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText((Join-Path $Target "manifest.json"), $json + "`n", $utf8NoBom)
}

function New-Stage([string]$Target, [string]$Browser) {
  Copy-RuntimeFiles $Target
  Write-StageManifest $Target $Browser
}

function New-Zip([string]$StagePath, [string]$Path) {
  if (Test-Path $Path) { Remove-Item $Path -Force }
  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $root = (Resolve-Path $StagePath).Path
  $archive = [System.IO.Compression.ZipFile]::Open($Path, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    Get-ChildItem -Path $root -Recurse -File | Sort-Object FullName | ForEach-Object {
      $relative = $_.FullName.Substring($root.Length) -replace '^[\\/]+', ''
      # AMO/Chrome require forward-slash entry names even on Windows.
      $entryName = $relative -replace '\\', '/'
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
        $archive,
        $_.FullName,
        $entryName,
        [System.IO.Compression.CompressionLevel]::Optimal
      ) | Out-Null
    }
  } finally {
    $archive.Dispose()
  }
}

if ($InitKey) {
  $openssl = Find-OpenSSL
  if (-not $openssl) {
    throw "openssl.exe not found. Install Git for Windows or OpenSSL first. Git for Windows includes it at C:\Program Files\Git\usr\bin\openssl.exe."
  }
  $keyDirectory = Split-Path -Parent $KeyPath
  New-Item -ItemType Directory -Path $keyDirectory -Force | Out-Null
  if (Test-Path $KeyPath) {
    throw "Refusing to overwrite the existing key: $KeyPath. Move it aside first."
  }
  $code = Invoke-Native $openssl @("genpkey", "-algorithm", "RSA", "-pkeyopt", "rsa_keygen_bits:2048", "-out", $KeyPath)
  if ($code -ne 0) { throw "openssl could not create the signing key." }
  $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
  $acl = Invoke-Native "icacls" @($KeyPath, "/inheritance:r", "/grant:r", "${identity}:(R,W)")
  if ($acl -ne 0) {
    Write-Warning "Could not restrict the key file ACL. Check permissions manually."
  }
  Write-Host "Created private key: $KeyPath"
  $public = Write-PublicKey
  Write-Host ""
  Write-Host "Back the private key up somewhere safe. Losing it requires Chrome Web"
  Write-Host "Store support and can take up to a week to recover."
  Write-Host ""
  Get-Content $public
  exit 0
}

if ($PublicKey) {
  $public = Write-PublicKey
  Write-Host ""
  Get-Content $public
  exit 0
}

$version = (Get-Content $ManifestPath -Raw | ConvertFrom-Json).version
if (-not $version) { $version = "dev" }

New-Stage $Stage "chrome"
New-Stage $FirefoxStage "firefox"
$zip = Join-Path $Dist ("jotxt-extension-{0}.zip" -f $version)
$firefoxZip = Join-Path $Dist ("jotxt-extension-{0}-firefox.zip" -f $version)
New-Zip $Stage $zip
Write-Host "Chrome package:  $zip"
New-Zip $FirefoxStage $firefoxZip
Write-Host "Firefox package: $firefoxZip"

if ($ZipOnly) { exit 0 }

if (-not (Test-Path $KeyPath)) {
  throw "No signing key found at $KeyPath. Create one with -InitKey, or pass -KeyPath. Use the same key that matches the public key already registered in Chrome Web Store."
}

$chrome = Find-Chrome
if (-not $chrome) {
  throw "Chrome was not found. Install Google Chrome or pass -ChromePath 'C:\Program Files\Google\Chrome\Application\chrome.exe'."
}

$publicKeyPath = Join-Path $Dist "jotxt-extension-public.pem"
if (Find-OpenSSL) {
  $publicKeyPath = Write-PublicKey
} elseif (-not (Test-Path $publicKeyPath)) {
  throw "openssl.exe was not found and dist\jotxt-extension-public.pem is missing. Install Git for Windows or OpenSSL, or copy the public key file."
}
$packProfile = Join-Path $Dist ".chrome-pack-profile"
if (Test-Path $packProfile) { Remove-Item $packProfile -Recurse -Force }
$packed = Join-Path $Dist "package.crx"
if (Test-Path $packed) { Remove-Item $packed -Force }

Invoke-Native $chrome @("--pack-extension=$Stage", "--pack-extension-key=$KeyPath", "--user-data-dir=$packProfile", "--no-first-run", "--no-default-browser-check") | Out-Null
if (-not (Test-Path $packed)) {
  Start-Sleep -Milliseconds 700
}
if (-not (Test-Path $packed)) {
  throw "Chrome did not produce a CRX. Close all Chrome windows and try again, or pass -ChromePath."
}

$output = Join-Path $Dist ("jotxt-extension-{0}.crx" -f $version)
Move-Item $packed $output -Force
Remove-Item $packProfile -Recurse -Force -ErrorAction SilentlyContinue

Write-Host "Signed package: $output"
Write-Host "Public key:     $publicKeyPath"
Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. Chrome Web Store -> Package -> Verified CRX Uploads -> Opt In."
Write-Host "  2. Paste the contents of the public key file."
Write-Host "  3. Upload $output with 'Upload New Package' from now on."
Write-Host ""
Write-Host "Keep the private key ($KeyPath) offline and backed up. Never commit it."
