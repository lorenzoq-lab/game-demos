# tools/bootstrap.ps1: gets a fresh Windows checkout ready for game sources
# (docs/ARCHITECTURE.md, section 9). Needs only git and Windows PowerShell 5.1.
# A person runs it, never an agent: it downloads tools and signs in to Google.
#
#   powershell -ExecutionPolicy Bypass -File tools\bootstrap.ps1
#
# Uses Node 24 from PATH when there is one; otherwise downloads the portable
# Node pinned in tools\tools.lock.json into .tools\node, checks its SHA-256
# against the lock before unpacking it, and uses that. Then runs npm run setup
# (tools\setup.ts) with it, passing any arguments on (-- --check only checks).
# Kept to ASCII: PowerShell 5.1 reads a file without a byte-order mark as ANSI.
#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$Root = Split-Path -Parent $PSScriptRoot
$Lock = Get-Content -Raw -Path (Join-Path $Root 'tools\tools.lock.json') | ConvertFrom-Json
$Version = $Lock.node.version
$LocalNode = Join-Path $Root '.tools\node\node.exe'

function Get-UsableNode {
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) {
        $v = & $cmd.Source --version
        if ($v -match '^v(\d+)\.' -and [int]$Matches[1] -ge 24) { return $cmd.Source }
    }
    if (Test-Path $LocalNode) { return $LocalNode }
    return $null
}

function Install-PortableNode {
    $platform = 'win32-x64'
    if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { $platform = 'win32-arm64' }
    $entry = $Lock.node.files.$platform
    if (-not $entry -or $entry.sha256 -notmatch '^[0-9a-f]{64}$') {
        throw "tools\tools.lock.json has no Node ${Version} for ${platform}: install Node 24 yourself, then run npm run setup."
    }
    $downloads = Join-Path $Root '.tools\downloads'
    New-Item -ItemType Directory -Force -Path $downloads | Out-Null
    $zip = Join-Path $downloads ([IO.Path]::GetFileName(([Uri]$entry.url).AbsolutePath))
    Write-Host "Node ${Version}: downloading $($entry.url)"
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing -Uri $entry.url -OutFile $zip
    $actual = (Get-FileHash -Algorithm SHA256 -Path $zip).Hash.ToLowerInvariant()
    if ($actual -ne $entry.sha256) {
        Remove-Item -Force -Path $zip
        throw "Node ${Version}: SHA-256 is $actual, the lock says $($entry.sha256). Nothing was installed."
    }
    $unpack = Join-Path $downloads 'node'
    if (Test-Path $unpack) { Remove-Item -Recurse -Force -Path $unpack }
    Expand-Archive -Path $zip -DestinationPath $unpack
    $inner = Get-ChildItem -Path $unpack -Directory | Select-Object -First 1
    if (-not $inner -or -not (Test-Path (Join-Path $inner.FullName 'node.exe'))) {
        throw "Node ${Version}: node.exe was not in $zip"
    }
    $target = Split-Path -Parent $LocalNode
    if (Test-Path $target) { Remove-Item -Recurse -Force -Path $target }
    Move-Item -Path $inner.FullName -Destination $target
    return $LocalNode
}

$node = Get-UsableNode
if (-not $node) { $node = Install-PortableNode }
Write-Host "Node: $node"
& $node (Join-Path $Root 'tools\setup.ts') @args
exit $LASTEXITCODE
