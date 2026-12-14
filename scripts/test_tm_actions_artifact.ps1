$ErrorActionPreference = "Stop"
. (Join-Path $PSScriptRoot 'lib/TmActionsArtifact.ps1')

function Assert-Rejected([scriptblock]$Operation, [string]$Reason) {
    try { & $Operation | Out-Null } catch {
        if ($_.Exception.Message -like "*$Reason*") { return }
        throw
    }
    throw "Expected rejection: $Reason"
}

# A green Linux job is insufficient: use only the correct completed main run.
$repo = 'rusliksu/terraforming-mars'
$sha = 'a' * 40
$run = @{
    id = 49362245842L; head_repository = @{full_name = $repo}; path = '.github/workflows/main.yml'
    head_branch = 'main'; event = 'push'; head_sha = $sha; status = 'completed'; conclusion = 'success'
}
Assert-TmActionsRun $run $sha $repo
foreach ($change in @(@{event='pull_request'}, @{head_branch='feature'}, @{head_sha=('b' * 40)},
        @{path='.github/workflows/other.yml'}, @{head_repository=@{full_name='someone/fork'}})) {
    $other = $run.Clone()
    foreach ($key in $change.Keys) { $other[$key] = $change[$key] }
    Assert-Rejected { Assert-TmActionsRun $other $sha $repo } 'No matching CI push'
}
foreach ($status in @('in_progress', 'failure')) {
    $other = $run.Clone()
    if ($status -eq 'failure') { $other.conclusion = $status } else { $other.status = $status }
    Assert-Rejected { Assert-TmActionsRun $other $sha $repo } 'not successful'
}
$jobs = @('build-linux (26)', 'build-docker', 'build-windows (26)') | ForEach-Object { @{name=$_; conclusion='success'} }
$response = @{total_count=3; jobs=$jobs}
Assert-TmActionsJobs $response
$jobs[2].conclusion = 'failure'
Assert-Rejected { Assert-TmActionsJobs $response } 'unsuccessful CI jobs'

$item = @{
    name = "tm-$sha"; id = 16795528601L; expired = $false
    workflow_run = @{id=$run.id; head_sha=$sha}; digest = 'sha256:' + ('c' * 64)
}
$reply = @{total_count=1; artifacts=@($item)}
$selected = Get-TmRunArtifact $reply $run.id $sha
if ($selected.id -ne 16795528601L) { throw 'Incorrect artifact ID' }
foreach ($change in @(@{expired=$true}, @{digest=''}, @{name='tm-another'}, @{workflow_run=@{id=1; head_sha=$sha}})) {
    $other = $item.Clone()
    foreach ($key in $change.Keys) { $other[$key] = $change[$key] }
    Assert-Rejected { Get-TmRunArtifact @{total_count=1; artifacts=@($other)} $run.id $sha } 'ambiguous artifact'
}
$reply.total_count = 2
Assert-Rejected { Get-TmRunArtifact $reply $run.id $sha } 'ambiguous artifact'

# Reject corruption at either layer without a GitHub account or network.
$tmp = [IO.Directory]::CreateTempSubdirectory("tm-artifact-tests-")
try {
    $pkg = Join-Path $tmp.FullName "input"
    New-Item -ItemType Directory -Path $pkg | Out-Null
    $zip = Join-Path $tmp.FullName "test.zip"
    $dst = Join-Path $tmp.FullName "release.tar.gz"
    Set-Content -LiteralPath "$pkg/tm-release.tar.gz" -Value "not a tarball"
    @{gitSha=$sha; artifactSha256=("d" * 64)} | ConvertTo-Json | Set-Content "$pkg/tm-release.json"
    [IO.Compression.ZipFile]::CreateFromDirectory($pkg, $zip)
    Assert-Rejected { Assert-TmArtifactZip $zip $item.digest } 'ZIP digest mismatch'
    Assert-Rejected { Read-TmReleasePackage $zip $dst ('b' * 40) } 'manifest does not match'
    Assert-Rejected { Read-TmReleasePackage $zip $dst $sha } 'archive SHA-256 mismatch'

    # Exercise the actual ZIP/TAR readers, including the Node lock hash used for promote.
    $src = Join-Path $tmp.FullName 'src'
    foreach ($path in @('build/src/server/server.js', 'build/src/server/tools/validate_saved_games.js',
            'build/main-a.js', 'build/client-a.css', 'build/src/genfiles/settings.json', 'assets/Prototype.ttf',
            'elo/index.html', 'elo/elo-api.js', 'package.json', 'README.md', 'CHANGELOG.md')) {
        New-Item -ItemType File -Path (Join-Path $src $path) -Force | Out-Null
    }
    Set-Content "$src/build/index.html" '<script src="/main-a.js"></script><link href="/client-a.css">'
    Set-Content "$src/build/src/genfiles/settings.json" '{"head":"aaaaaaaa"}'
    Set-Content "$src/package-lock.json" -NoNewline -Encoding utf8BOM -Value "{}`r`n"
    & tar -czf "$pkg/tm-release.tar.gz" -C $src build assets elo package.json package-lock.json README.md CHANGELOG.md
    if ($LASTEXITCODE) { throw "Could not create fixture" }
    $hash = (Get-FileHash "$pkg/tm-release.tar.gz").Hash.ToLowerInvariant()
    @{gitSha=$sha; artifactSha256=$hash} | ConvertTo-Json | Set-Content "$pkg/tm-release.json"
    [IO.Compression.ZipFile]::CreateFromDirectory($pkg, "$zip.valid")
    $valid = Read-TmReleasePackage "$zip.valid" "$dst.valid" $sha
    $expected = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes("{}`n")))
    if ($valid.DependencyHash -ne $expected -or (Get-FileHash "$dst.valid").Hash -ne $hash -or $valid.ArtifactSha256 -ne $hash) {
        throw 'Promote key or original payload was not preserved.'
    }
} finally {
    $tmp.Delete($true)
}
Write-Host "tm Actions artifact guards: OK"
