function Assert-TmActionsRun {
    param($Run, [string]$GitSha, [string]$Repository)

    if ($Run.id -notmatch '^[1-9][0-9]*$' -or $Run.head_repository.full_name -ne $Repository -or
        $Run.path -cne '.github/workflows/main.yml' -or $Run.event -cne 'push' -or
        $Run.head_branch -cne 'main' -or $Run.head_sha -cne $GitSha) {
        throw "No matching CI push on $Repository main for $GitSha."
    }
    if ($Run.status -ne 'completed' -or $Run.conclusion -ne 'success') {
        throw "CI run $($Run.id) for $GitSha is not successful: $($Run.status) $($Run.conclusion)."
    }
}

function Assert-TmActionsJobs {
    param($Response)

    $jobs = @($Response.jobs)
    if ($jobs.Count -ne $Response.total_count -or ($jobs | Where-Object { $_.conclusion -ne 'success' }) -or
        'build-linux (26)' -notin $jobs.name -or 'build-windows (26)' -notin $jobs.name -or 'build-docker' -notin $jobs.name) {
        throw 'Missing or unsuccessful CI jobs for the release.'
    }
}

function Get-TmRunArtifact {
    param($Response, [long]$RunId, [string]$GitSha)

    $artifact = $Response.artifacts | Select-Object -First 1
    if ($Response.total_count -ne 1 -or $artifact.id -notmatch '^[1-9][0-9]*$' -or
        $artifact.name -cne "tm-$GitSha" -or $artifact.expired -ne $false -or
        $artifact.workflow_run.id -ne $RunId -or $artifact.workflow_run.head_sha -cne $GitSha -or
        $artifact.digest -cnotmatch '^sha256:[0-9a-f]{64}$') {
        throw "Missing, expired or ambiguous artifact tm-$GitSha for CI run $RunId."
    }
    return $artifact
}

function Assert-TmArtifactZip {
    param([string]$ZipPath, [string]$Digest)

    $hash = (Get-FileHash -LiteralPath $ZipPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ("sha256:$hash" -cne $Digest) { throw "GitHub ZIP digest mismatch." }
}

function Read-TmReleasePackage {
    param([string]$ZipPath, [string]$ArchivePath, [string]$GitSha)

    $zip = [IO.Compression.ZipFile]::OpenRead($ZipPath)
    try {
        $metadata = $zip.GetEntry('tm-release.json')
        $payload = $zip.GetEntry('tm-release.tar.gz')
        if ($zip.Entries.Count -ne 2 -or !$metadata -or !$payload -or $metadata.Length -gt 4096) {
            throw 'Unexpected GitHub artifact contents.'
        }
        $reader = [IO.StreamReader]::new($metadata.Open())
        try { $manifest = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
        if ($manifest.gitSha -cne $GitSha -or $manifest.artifactSha256 -cnotmatch '^[0-9a-f]{64}$') {
            throw 'Release manifest does not match the requested commit or lacks a valid SHA-256.'
        }
        # Only write the expected payload. Do not extract arbitrary ZIP paths.
        [IO.Compression.ZipFileExtensions]::ExtractToFile($payload, $ArchivePath, $false)
    } finally {
        $zip.Dispose()
    }

    $hash = (Get-FileHash -LiteralPath $ArchivePath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($hash -cne $manifest.artifactSha256) { throw 'Release archive SHA-256 mismatch.' }

    $files = [Collections.Generic.Dictionary[string,datetime]]::new([StringComparer]::Ordinal)
    $index = $settings = $lockHash = $null
    $inputFile = [IO.File]::OpenRead($ArchivePath)
    try {
        $gzip = [IO.Compression.GZipStream]::new($inputFile, [IO.Compression.CompressionMode]::Decompress)
        $tar = [System.Formats.Tar.TarReader]::new($gzip)
        try {
            while ($entry = $tar.GetNextEntry()) {
                $name = $entry.Name
                if ($name -match '(^/|\\|:|(^|/)\.\.(/|$))' -or $entry.EntryType -notin @('Directory', 'RegularFile', 'V7RegularFile')) {
                    throw "Unsafe release archive entry: $name"
                }
                if ($entry.EntryType -eq 'Directory') { continue }
                $files.Add($name, $entry.ModificationTime.UtcDateTime)
                if ($name -cin @('package-lock.json', 'build/index.html', 'build/src/genfiles/settings.json')) {
                    $text = [IO.StreamReader]::new($entry.DataStream, [Text.Encoding]::UTF8, $true, 1024, $true)
                    try { $content = $text.ReadToEnd() } finally { $text.Dispose() }
                    switch -CaseSensitive ($name) {
                        'build/index.html' { $index = $content }
                        'build/src/genfiles/settings.json' { $settings = $content | ConvertFrom-Json }
                        'package-lock.json' {
                            if (!$content) { throw 'Empty release lockfile.' }
                            # Match the normalized lock hash verified by promotion.
                            $bytes = [Text.Encoding]::UTF8.GetBytes($content.Replace("`r`n", "`n"))
                            $lockHash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($bytes)).ToLowerInvariant()
                        }
                    }
                }
            }
        } finally {
            $tar.Dispose()
        }
    } finally {
        $inputFile.Dispose()
    }

    if (!$lockHash) { throw 'Empty or missing release lockfile.' }
    if ($files.ContainsKey('build/main.js') -or $files.ContainsKey('build/vendors.js') -or $files.ContainsKey('assets/release.json')) {
        throw 'Release contains stale client bundles or a deployment manifest.'
    }
    if ($settings.head -notmatch '^[0-9a-f]{7,40}$' -or -not $GitSha.StartsWith($settings.head)) {
        throw 'Compiled server does not match the requested commit.'
    }
    $entries = [regex]::Matches($index, '(?:src|href)="/([^"\s]+\.(?:js|css))"') | ForEach-Object { $_.Groups[1].Value }
    $main = @($entries -clike 'main-*.js')
    if ($main.Count -ne 1 -or -not ($entries -clike 'client-*.css')) { throw 'Missing Vite entry points.' }
    $required = @('build/src/server/server.js', 'build/src/server/tools/validate_saved_games.js',
        'assets/Prototype.ttf', 'elo/index.html', 'elo/elo-api.js', 'package.json', 'package-lock.json', 'README.md', 'CHANGELOG.md')
    $required += $entries | ForEach-Object { "build/$_" }
    foreach ($path in $required) {
        if (!$files.ContainsKey($path)) { throw "Missing release file: $path" }
    }
    [pscustomobject]@{
        ArtifactSha256 = $hash
        DependencyHash = $lockHash
        BuildMainJsMtimeUtc = $files["build/$($main[0])"].ToString('o')
    }
}
