$ErrorActionPreference = "Stop"

. (Join-Path $PSScriptRoot "lib\TmSentryRelease.ps1")

function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) {
        throw $Message
    }
}

$sha = "0123456789abcdef0123456789abcdef01234567"
$snapshot = [pscustomobject]@{
    environments = [pscustomobject]@{
        staging = [pscustomobject]@{
            manifest = [pscustomobject]@{
                environment = "staging"
                gitSha = $sha.ToUpperInvariant()
                sourceTreeClean = $true
            }
        }
    }
}

Assert-True ((Get-TmStagingReleaseGitSha -Snapshot $snapshot) -eq $sha) "Snapshot SHA was not normalized."
Assert-True ((Get-TmStagingReleaseGitSha -Snapshot $snapshot -ExpectedGitSha $sha) -eq $sha) "Expected SHA was not verified."

$snapshot.environments.staging.manifest.sourceTreeClean = $false
try {
    Get-TmStagingReleaseGitSha -Snapshot $snapshot | Out-Null
    throw "Dirty release manifest was accepted."
} catch {
    Assert-True ($_.Exception.Message -match "clean source tree") "Dirty manifest failed for an unexpected reason."
}

$python = Get-Command python -ErrorAction Stop | Select-Object -First 1
& $python.Source -m py_compile (Join-Path $PSScriptRoot "lib\tm_sentry_release_remote.py")
if ($LASTEXITCODE -ne 0) {
    throw "Sentry remote reporter did not compile."
}
& $python.Source -m unittest (Join-Path $PSScriptRoot "tests\test_tm_sentry_release_remote.py")
if ($LASTEXITCODE -ne 0) {
    throw "Sentry remote reporter tests failed."
}

$prodUnit = Get-Content -Raw (Join-Path $PSScriptRoot "systemd/tm-server.service.template")
Assert-True ($prodUnit.Contains('ExecStart=/usr/bin/env SENTRY_ENVIRONMENT=production __NODE_BIN__/node build/src/server/server.js')) "Prod must override the shared staging environment for the server process."
foreach ($name in @("staging", "preview")) {
    $unit = Get-Content -Raw (Join-Path $PSScriptRoot "systemd/tm-server-$name.service.template")
    Assert-True (-not $unit.Contains('SENTRY_ENVIRONMENT=production')) "Unexpected production reporting in $name."
}

$stagingSource = Get-Content -Raw (Join-Path $PSScriptRoot "deploy_tm_staging.ps1")
$preflightIndex = $stagingSource.IndexOf('-PreflightOnly')
$deployIndex = $stagingSource.IndexOf('& pwsh @args')
$smokeIndex = $stagingSource.IndexOf('& pwsh -File $smokeScript')
$snapshotIndex = $stagingSource.IndexOf('$postSnapshotJson =')
$reportIndex = $stagingSource.IndexOf('-ReleaseGitSha $servedGitSha')
Assert-True ($preflightIndex -ge 0 -and $preflightIndex -lt $deployIndex) "Sentry preflight must happen before deploy."
Assert-True ($deployIndex -lt $smokeIndex -and $smokeIndex -lt $snapshotIndex -and $snapshotIndex -lt $reportIndex) "Sentry reporting order is not deploy -> smoke -> snapshot -> report."
Assert-True ($stagingSource.Contains('Sentry deploy: skipped because -SkipSmoke was requested.')) "SkipSmoke does not explicitly skip Sentry deploy reporting."

$prodSource = Get-Content -Raw (Join-Path $PSScriptRoot "release_tm_prod.ps1")
$prodPreflightIndex = $prodSource.IndexOf('-Target prod -PreflightOnly')
$stagingVerifyIndex = $prodSource.IndexOf('-Environment staging -RequireReleaseManifest -CreateGame')
$promoteIndex = $prodSource.IndexOf('& pwsh @promoteArgs')
$prodVerifyIndex = $prodSource.IndexOf('-Environment prod -RequireReleaseManifest -OutputJson')
$postSnapshotIndex = $prodSource.IndexOf('-OutputPath $postSnapshotPath -OutputJson')
$prodReportIndex = $prodSource.IndexOf('-ReleaseGitSha $sentryReleaseGitSha')
$prodReportTargetIndex = $prodSource.IndexOf('-Target prod', $postSnapshotIndex)
Assert-True ($prodPreflightIndex -ge 0 -and $prodPreflightIndex -lt $stagingVerifyIndex) "Sentry prod preflight must happen before staging smoke or promote."
Assert-True ($stagingVerifyIndex -lt $promoteIndex -and $promoteIndex -lt $prodVerifyIndex -and $prodVerifyIndex -lt $postSnapshotIndex -and $postSnapshotIndex -lt $prodReportIndex) "Sentry prod reporting order is not verify staging -> promote -> verify prod -> post-snapshot -> report."
Assert-True ($prodReportTargetIndex -gt $postSnapshotIndex -and $prodReportTargetIndex -lt $prodReportIndex) "Prod Sentry report does not target production after post-snapshot."
Assert-True ($prodSource.Contains('Sentry deploy: skipped because -SkipProdVerify was requested.')) "SkipProdVerify does not explicitly skip Sentry deploy reporting."

$helperSource = Get-Content -Raw (Join-Path $PSScriptRoot "lib\TmSentryRelease.ps1")
$reportSource = Get-Content -Raw (Join-Path $PSScriptRoot "report_tm_sentry_release.ps1")
Assert-True ($helperSource.Contains('--target $Target --preflight-only')) "Remote preflight does not pass the Sentry target."
Assert-True ($helperSource.Contains('--target $Target --release $ReleaseGitSha')) "Remote release report does not pass the Sentry target."
Assert-True ($reportSource.Contains('[ValidateSet("staging", "prod")]')) "Sentry reporter wrapper does not validate the target."

$remoteSource = Get-Content -Raw (Join-Path $PSScriptRoot "lib\tm_sentry_release_remote.py")
Assert-True (-not $remoteSource.Contains('private-test-value')) "A test token leaked into the remote reporter."
Assert-True ($remoteSource.Contains('runtime_token_lines=0')) "Remote preflight does not report the runtime isolation result."

Write-Host "TM Sentry release tests passed."
