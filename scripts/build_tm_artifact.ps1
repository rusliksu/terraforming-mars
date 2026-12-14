# Package the existing build, without deployment metadata or live Elo data.
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $head = git rev-parse HEAD
    if ($LASTEXITCODE -ne 0 -or ($env:GITHUB_SHA -and $env:GITHUB_SHA -ne $head)) {
        throw "Checkout does not match the workflow commit: $head"
    }

    $settings = Get-Content -LiteralPath 'build/src/genfiles/settings.json' -Raw | ConvertFrom-Json
    if ($settings.head -notmatch '^[0-9a-f]{7,40}$' -or -not $head.StartsWith($settings.head)) {
        throw "Stale build: expected $head, found $($settings.head). Run npm run build."
    }

    $html = Get-Content -LiteralPath 'build/index.html' -Raw
    $entries = [regex]::Matches($html, '(?:src|href)="/([^"]+\.(?:js|css))"') | ForEach-Object { $_.Groups[1].Value }
    if (-not ($entries -like 'main-*.js') -or -not ($entries -like 'client-*.css')) {
        throw 'Missing Vite entry script or stylesheet in build/index.html.'
    }
    $required = @('src/server/server.js', 'src/server/tools/validate_saved_games.js') + $entries
    foreach ($file in $required) {
        if (-not (Test-Path -LiteralPath "build/$file" -PathType Leaf)) {
            throw "Missing build/$file"
        }
    }

    # Keep the same Elo allowlist as deploy_tm_server.ps1. Never archive the whole elo directory.
    $elo = @(
        'index.html', 'audit_player_names.py', 'elo-api.js', 'elo_aliases.py',
        'excluded_games.json', 'fix_elo_dupes.py', 'import_gamedb_to_elo.py',
        'migrate_elo_nicknames.py', 'player_name_aliases.json', 'player_name_overrides.json',
        'tm-sync-elo.py'
    )
    $assets = git -c core.quotepath=false ls-files -- assets
    if ($LASTEXITCODE -ne 0 -or $assets -notcontains 'assets/Prototype.ttf') {
        throw 'Missing tracked game assets.'
    }
    $files = @('build', 'package.json', 'package-lock.json', 'README.md', 'CHANGELOG.md')
    $files += $elo | ForEach-Object { "elo/$_" }
    $files += $assets | Where-Object { $_ -notmatch '^assets/(elo/|release\.json$|locales/)' }
    $files += Get-ChildItem 'src/locales' -Directory | ForEach-Object { "assets/locales/$($_.Name).json" }

    New-Item -ItemType Directory -Force -Path 'dist' | Out-Null
    $archive = 'dist/tm-release.tar.gz'
    $files | tar -czf $archive --exclude='build/tests' --exclude='*.tsbuildinfo' -T -
    if ($LASTEXITCODE -ne 0) { throw 'Failed to package the release.' }

    $digest = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
    [ordered]@{gitSha = $head; artifactSha256 = $digest} | ConvertTo-Json |
        Set-Content -LiteralPath 'dist/tm-release.json' -Encoding utf8NoBOM
    Write-Host "Packaged $archive git=$head sha256=$digest"
} finally {
    Pop-Location
}
