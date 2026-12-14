#requires -Version 7.4
# Native stdout redirection must preserve the ZIP bytes (PowerShell 7.4+).
param(
    [Parameter(Mandatory)][ValidatePattern('^[0-9a-f]{40}$')][string]$GitSha,
    [Parameter(Mandatory)][string]$ArchivePath
)

$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot 'lib/TmActionsArtifact.ps1')

$repo = 'rusliksu/terraforming-mars'
$gh = if ($IsWindows) { 'gh.exe' } else { 'gh' }
$gh = (Get-Command $gh -CommandType Application -ErrorAction Stop).Source
$GitSha = $GitSha.ToLowerInvariant()

function Get-ActionsJson([string]$Path) {
    $json = & $gh api --hostname github.com "repos/$repo/actions/$Path"
    if ($LASTEXITCODE -ne 0) { throw "GitHub Actions request failed: $Path" }
    return ($json | ConvertFrom-Json)
}

# Do not fall back to an older run while the latest one is pending or failed.
$runs = Get-ActionsJson "workflows/main.yml/runs?branch=main&event=push&head_sha=$GitSha&per_page=1"
$run = $runs.workflow_runs | Select-Object -First 1
Assert-TmActionsRun -Run $run -GitSha $GitSha -Repository $repo
$jobs = Get-ActionsJson "runs/$($run.id)/jobs?filter=latest&per_page=100"
Assert-TmActionsJobs -Response $jobs
$artifacts = Get-ActionsJson "runs/$($run.id)/artifacts?name=tm-$GitSha"
$artifact = Get-TmRunArtifact -Response $artifacts -RunId $run.id -GitSha $GitSha

Write-Host "Downloading GitHub Actions run=$($run.id) artifact=$($artifact.id) git=$GitSha"
$zipPath = Join-Path ([IO.Path]::GetTempPath()) ('tm-actions-' + [guid]::NewGuid().ToString('N') + '.zip')
try {
    & $gh api --hostname github.com "repos/$repo/actions/artifacts/$($artifact.id)/zip" > $zipPath
    if ($LASTEXITCODE -ne 0) { throw "Could not download GitHub artifact $($artifact.id)." }
    Assert-TmArtifactZip -ZipPath $zipPath -Digest $artifact.digest
    $release = Read-TmReleasePackage -ZipPath $zipPath -ArchivePath $ArchivePath -GitSha $GitSha
    [pscustomobject]@{
        RunId = $run.id
        ArtifactId = $artifact.id
        ArtifactSha256 = $release.ArtifactSha256
        BuildMainJsMtimeUtc = $release.BuildMainJsMtimeUtc
        DependencyHash = $release.DependencyHash
    }
} finally {
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
}
