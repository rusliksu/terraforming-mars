$ErrorActionPreference = "Stop"

function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) { throw $Message }
}

$tempRoot = Join-Path ([IO.Path]::GetTempPath()) ("tm-refresh-test-" + [guid]::NewGuid().ToString("N"))
$oldPath = $env:PATH
$oldNpmLog = $env:FAKE_NPM_LOG
try {
    $origin = Join-Path $tempRoot "origin.git"
    $seed = Join-Path $tempRoot "seed"
    $runner = Join-Path $tempRoot "runner"
    $release = Join-Path $tempRoot "release"
    $bin = Join-Path $tempRoot "bin"
    $npmLog = Join-Path $tempRoot "npm.log"
    New-Item -ItemType Directory -Path $bin -Force | Out-Null

    & git init --bare --initial-branch=main $origin | Out-Null
    & git clone --quiet $origin $seed; if ($LASTEXITCODE) { throw "clone seed failed" }
    & git -C $seed checkout -q -B main
    Set-Content -LiteralPath (Join-Path $seed "README.md") -Value "seed"
    & git -C $seed add README.md
    & git -C $seed -c user.name=Test -c user.email=test@example.invalid commit -q -m "seed"
    & git -C $seed push -q -u origin main
    & git clone --quiet --branch main $origin $runner; if ($LASTEXITCODE) { throw "clone runner failed" }
    & git clone --quiet --branch main $origin $release; if ($LASTEXITCODE) { throw "clone release failed" }
    New-Item -ItemType Directory -Path (Join-Path $runner "scripts") -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot "refresh_tm_release_checkout.ps1") -Destination (Join-Path $runner "scripts\refresh_tm_release_checkout.ps1")

    if ($IsWindows) {
        $npmPath = Join-Path $bin "npm.cmd"
        Set-Content -LiteralPath $npmPath -Encoding ascii -Value "@echo off","@echo %*>>`"%FAKE_NPM_LOG%`"","@exit /b 0"
    } else {
        $npmPath = Join-Path $bin "npm"
        Set-Content -LiteralPath $npmPath -Encoding utf8NoBOM -Value '#!/bin/sh', 'printf "%s\n" "$*" >> "$FAKE_NPM_LOG"', 'exit 0'
        & chmod +x $npmPath
    }
    $env:PATH = $bin + [IO.Path]::PathSeparator + $oldPath
    $env:FAKE_NPM_LOG = $npmLog
    $refreshScript = Join-Path $runner "scripts\refresh_tm_release_checkout.ps1"

    Set-Content -LiteralPath (Join-Path $seed "change.txt") -Value "git-only update"
    & git -C $seed add change.txt
    & git -C $seed -c user.name=Test -c user.email=test@example.invalid commit -q -m "second"
    & git -C $seed push -q origin main
    $expected = (& git -C $seed rev-parse HEAD).Trim()
    & $refreshScript -ReleaseRoot $release | Out-Null
    $actual = (& git -C $release rev-parse HEAD).Trim()
    Assert-True ($actual -eq $expected) "Default refresh did not fast-forward release checkout."
    Assert-True (-not (Test-Path -LiteralPath $npmLog)) "Default refresh invoked npm and still needs a local build."
    Assert-True (-not (Test-Path -LiteralPath (Join-Path $release "build"))) "Default refresh created a local build directory."

    Set-Content -LiteralPath (Join-Path $seed "change2.txt") -Value "local build opt-in"
    & git -C $seed add change2.txt
    & git -C $seed -c user.name=Test -c user.email=test@example.invalid commit -q -m "third"
    & git -C $seed push -q origin main
    $expected = (& git -C $seed rev-parse HEAD).Trim()
    & $refreshScript -ReleaseRoot $release -LocalBuild | Out-Null
    $actual = (& git -C $release rev-parse HEAD).Trim()
    Assert-True ($actual -eq $expected) "LocalBuild refresh did not fast-forward release checkout."
    Assert-True (Test-Path -LiteralPath $npmLog) "LocalBuild refresh did not invoke npm."
    $calls = Get-Content -LiteralPath $npmLog -Raw
    Assert-True ($calls -match "ci" -and $calls -match "run build") "LocalBuild refresh did not run npm ci and npm run build."
    Write-Host "tm refresh release checkout tests: OK"
} finally {
    $env:PATH = $oldPath
    if ($null -eq $oldNpmLog) { Remove-Item Env:FAKE_NPM_LOG -ErrorAction SilentlyContinue } else { $env:FAKE_NPM_LOG = $oldNpmLog }
    if (Test-Path -LiteralPath $tempRoot) { Remove-Item -LiteralPath $tempRoot -Recurse -Force -ErrorAction SilentlyContinue }
}
