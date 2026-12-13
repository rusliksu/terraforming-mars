$ErrorActionPreference = "Stop"

$script:TmRemoteTransportCache = @{}

function Test-TmRemoteToolsIsWindows {
    try {
        if ([System.Runtime.InteropServices.RuntimeInformation]::IsOSPlatform([System.Runtime.InteropServices.OSPlatform]::Windows)) {
            return $true
        }
    } catch {
    }

    if (Get-Variable -Name IsWindows -Scope Global -ErrorAction SilentlyContinue) {
        return [bool]$global:IsWindows
    }

    return $env:OS -eq "Windows_NT" -or [System.IO.Path]::DirectorySeparatorChar -eq "\"
}

function Get-TmRemoteToolPath {
    param(
        [string]$EnvVarName,
        [string]$DefaultCommand
    )

    $override = [Environment]::GetEnvironmentVariable($EnvVarName)
    if (-not [string]::IsNullOrWhiteSpace($override)) {
        $resolvedOverride = Resolve-Path -LiteralPath $override -ErrorAction SilentlyContinue
        if ($null -eq $resolvedOverride) {
            throw "Configured path from $EnvVarName does not exist: $override"
        }
        return $resolvedOverride.Path
    }

    $command = Get-Command $DefaultCommand -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($null -eq $command) {
        return $null
    }

    return $command.Source
}

function Get-TmGitBashPath {
    $override = [Environment]::GetEnvironmentVariable("TM_GIT_BASH_PATH")
    if (-not [string]::IsNullOrWhiteSpace($override)) {
        $resolvedOverride = Resolve-Path -LiteralPath $override -ErrorAction SilentlyContinue
        if ($null -eq $resolvedOverride) {
            throw "Configured path from TM_GIT_BASH_PATH does not exist: $override"
        }
        return $resolvedOverride.Path
    }

    $candidates = @(
        "C:\Program Files\Git\bin\bash.exe",
        "C:\Program Files\Git\usr\bin\bash.exe"
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) {
            return (Resolve-Path -LiteralPath $candidate).Path
        }
    }

    $command = Get-Command bash.exe -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($null -eq $command) {
        return $null
    }

    if ($command.Source -notmatch "[\\/]Git[\\/]") {
        return $null
    }

    return $command.Source
}

function Get-TmNativeSshPath {
    return Get-TmRemoteToolPath -EnvVarName "TM_NATIVE_SSH_PATH" -DefaultCommand "ssh.exe"
}

function Get-TmNativeScpPath {
    return Get-TmRemoteToolPath -EnvVarName "TM_NATIVE_SCP_PATH" -DefaultCommand "scp.exe"
}

function ConvertTo-TmBashSingleQuotedValue {
    param(
        [AllowNull()]
        [string]$Value
    )

    if ($null -eq $Value) {
        return "''"
    }

    return "'" + $Value.Replace("'", "'`"`'`"`'") + "'"
}

function ConvertTo-TmGitBashPath {
    param(
        [string]$PathValue
    )

    $fullPath = [System.IO.Path]::GetFullPath($PathValue)
    $match = [regex]::Match($fullPath, "^(?<drive>[A-Za-z]):\\(?<rest>.*)$")
    if ($match.Success) {
        $drive = $match.Groups["drive"].Value.ToLowerInvariant()
        $rest = $match.Groups["rest"].Value -replace "\\", "/"
        if ([string]::IsNullOrEmpty($rest)) {
            return "/$drive"
        }
        return "/$drive/$rest"
    }

    return $fullPath -replace "\\", "/"
}

function Invoke-TmProcessProbe {
    param(
        [string]$FilePath,
        [string[]]$ArgumentList
    )

    $stdoutPath = Join-Path $env:TEMP ("tm-remote-probe-out-{0}.txt" -f ([guid]::NewGuid().ToString("N")))
    $stderrPath = Join-Path $env:TEMP ("tm-remote-probe-err-{0}.txt" -f ([guid]::NewGuid().ToString("N")))

    try {
        $process = Start-Process -FilePath $FilePath -ArgumentList $ArgumentList -NoNewWindow -PassThru -Wait -RedirectStandardOutput $stdoutPath -RedirectStandardError $stderrPath
        $stdout = if (Test-Path -LiteralPath $stdoutPath) { Get-Content -LiteralPath $stdoutPath -Raw } else { "" }
        $stderr = if (Test-Path -LiteralPath $stderrPath) { Get-Content -LiteralPath $stderrPath -Raw } else { "" }
        return [pscustomobject]@{
            ExitCode = $process.ExitCode
            StdOut = $stdout
            StdErr = $stderr
        }
    } finally {
        Remove-Item -LiteralPath $stdoutPath -Force -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $stderrPath -Force -ErrorAction SilentlyContinue
    }
}

function Assert-TmRemoteCommandSucceeded {
    param(
        [int]$ExitCode,
        [string]$Context,
        [AllowNull()]
        [object[]]$Output
    )

    if ($ExitCode -eq 0) {
        return
    }

    $outputText = (@($Output) | Where-Object { $null -ne $_ } | ForEach-Object { $_.ToString() }) -join [Environment]::NewLine
    if ([string]::IsNullOrWhiteSpace($outputText)) {
        throw "$Context failed with exit code $ExitCode."
    }

    throw "$Context failed with exit code $ExitCode.`n$outputText"
}

function Invoke-TmExternalCommand {
    param(
        [string]$FilePath,
        [string[]]$ArgumentList,
        [string]$Context
    )

    $probe = Invoke-TmProcessProbe -FilePath $FilePath -ArgumentList $ArgumentList
    $output = @()
    if (-not [string]::IsNullOrEmpty($probe.StdOut)) {
        $output += $probe.StdOut.TrimEnd()
    }
    if (-not [string]::IsNullOrEmpty($probe.StdErr)) {
        $output += $probe.StdErr.TrimEnd()
    }

    Assert-TmRemoteCommandSucceeded -ExitCode $probe.ExitCode -Context $Context -Output $output
    return $output
}

function Test-TmNativeSshConnection {
    param(
        [string]$ExecutablePath,
        [string]$HostAlias
    )

    if ([string]::IsNullOrWhiteSpace($ExecutablePath)) {
        return $false
    }

    try {
        $probe = Invoke-TmProcessProbe -FilePath $ExecutablePath -ArgumentList @(
            "-o", "BatchMode=yes",
            "-o", "ConnectTimeout=5",
            $HostAlias,
            "echo tm-ssh-probe"
        )
        return $probe.ExitCode -eq 0 -and $probe.StdOut.Trim() -eq "tm-ssh-probe"
    } catch {
        return $false
    }
}

function Get-TmRemoteTransport {
    param(
        [string]$HostAlias
    )

    $override = [Environment]::GetEnvironmentVariable("TM_REMOTE_TRANSPORT")
    if (-not [string]::IsNullOrWhiteSpace($override)) {
        $normalizedOverride = $override.Trim().ToLowerInvariant()
        if ($normalizedOverride -notin @("native", "gitbash")) {
            throw "Unsupported TM_REMOTE_TRANSPORT value: $override"
        }
        return $normalizedOverride
    }

    if ($script:TmRemoteTransportCache.ContainsKey($HostAlias)) {
        return $script:TmRemoteTransportCache[$HostAlias]
    }

    $transport = "native"
    if (Test-TmRemoteToolsIsWindows) {
        $gitBashPath = Get-TmGitBashPath
        $nativeSshPath = Get-TmNativeSshPath
        $nativeScpPath = Get-TmNativeScpPath

        if (-not [string]::IsNullOrWhiteSpace($gitBashPath)) {
            if ([string]::IsNullOrWhiteSpace($nativeSshPath) -or [string]::IsNullOrWhiteSpace($nativeScpPath)) {
                $transport = "gitbash"
            } elseif (-not (Test-TmNativeSshConnection -ExecutablePath $nativeSshPath -HostAlias $HostAlias)) {
                $transport = "gitbash"
            }
        }
    }

    $script:TmRemoteTransportCache[$HostAlias] = $transport
    return $transport
}

function Invoke-TmGitBashWrapper {
    param(
        [string]$ScriptBody
    )

    $bashPath = Get-TmGitBashPath
    if ([string]::IsNullOrWhiteSpace($bashPath)) {
        throw "Git Bash was selected for remote transport, but bash.exe was not found."
    }

    $wrapperPath = Join-Path $env:TEMP ("tm-remote-wrapper-{0}.sh" -f ([guid]::NewGuid().ToString("N")))
    try {
        Set-Content -LiteralPath $wrapperPath -Value $ScriptBody -Encoding ASCII
        return Invoke-TmExternalCommand -FilePath $bashPath -ArgumentList @($wrapperPath) -Context "Git Bash remote wrapper"
    } finally {
        Remove-Item -LiteralPath $wrapperPath -Force -ErrorAction SilentlyContinue
    }
}

function Get-TmSshOptionArguments {
    # Win32-OpenSSH (9.5p2 here) has no ControlMaster, so a dropped connection cannot be reused and
    # every call is a fresh TCP session. Keepalive keeps long payloads honest, and the wrappers
    # below retry a connection-level drop by default, which is what a busy deploy actually hits.
    return @(
        "-o", "BatchMode=yes",
        "-o", "ConnectTimeout=20",
        "-o", "ServerAliveInterval=15",
        "-o", "ServerAliveCountMax=4"
    )
}

function Test-TmTransientRemoteFailure {
    param(
        [string]$Message
    )

    if ([string]::IsNullOrWhiteSpace($Message)) {
        return $false
    }
    foreach ($pattern in @(
        "Connection reset",
        "kex_exchange_identification",
        "Connection closed by",
        "Connection timed out",
        "Operation timed out",
        "Broken pipe",
        "Resource temporarily unavailable"
    )) {
        if ($Message.IndexOf($pattern, [StringComparison]::OrdinalIgnoreCase) -ge 0) {
            return $true
        }
    }
    return $false
}

function Invoke-TmWithTransientRetry {
    param(
        [scriptblock]$Action,
        [string]$Context,
        [ValidateRange(1, 5)]
        [int]$MaxAttempts = 3
    )

    $attempt = 1
    $delaySeconds = 3
    while ($true) {
        try {
            return & $Action
        } catch {
            $failureMessage = $_.Exception.Message
            if ($attempt -ge $MaxAttempts -or -not (Test-TmTransientRemoteFailure -Message $failureMessage)) {
                throw
            }
            $firstLine = ($failureMessage -split [Environment]::NewLine)[0]
            Write-Host ("{0}: transient ssh failure ({1}); retry {2}/{3} in {4}s" -f $Context, $firstLine, $attempt, $MaxAttempts, $delaySeconds)
            Start-Sleep -Seconds $delaySeconds
            $attempt += 1
            $delaySeconds = [Math]::Min(15, $delaySeconds * 2)
        }
    }
}

function Invoke-TmSshCommand {
    param(
        [string]$HostAlias,
        [string]$RemoteCommand,
        # Opt-in alias kept for callers that predate retries being the default.
        [switch]$RetryTransient,
        # A connection-level drop is retried by default: it never reached the remote command.
        # Callers repeating a remote side effect that must not run twice can turn it off.
        [switch]$NoRetryTransient
    )

    if (-not $NoRetryTransient) {
        $hostForRetry = $HostAlias
        $commandForRetry = $RemoteCommand
        return Invoke-TmWithTransientRetry -Context "ssh $HostAlias" -Action {
            # A failed probe may have cached the gitbash fallback; re-probe native on the retry.
            $script:TmRemoteTransportCache.Remove($hostForRetry)
            Invoke-TmSshCommand -HostAlias $hostForRetry -RemoteCommand $commandForRetry -NoRetryTransient
        }
    }

    $transport = Get-TmRemoteTransport -HostAlias $HostAlias
    if ($transport -eq "native") {
        $sshPath = Get-TmNativeSshPath
        if ([string]::IsNullOrWhiteSpace($sshPath)) {
            throw "ssh.exe was not found."
        }
        return Invoke-TmExternalCommand -FilePath $sshPath -ArgumentList (@(Get-TmSshOptionArguments) + @($HostAlias, $RemoteCommand)) -Context "ssh $HostAlias"
    }

    $scriptBody = @(
        "set -euo pipefail"
        ("ssh {0} {1}" -f (ConvertTo-TmBashSingleQuotedValue $HostAlias), (ConvertTo-TmBashSingleQuotedValue $RemoteCommand))
    ) -join "`n"
    return Invoke-TmGitBashWrapper -ScriptBody $scriptBody
}

function Invoke-TmSshScript {
    param(
        [string]$HostAlias,
        [string]$ScriptText,
        # Opt-in alias kept for callers that predate retries being the default.
        [switch]$RetryTransient,
        # A connection-level drop is retried by default: it never reached the remote command.
        # Callers repeating a remote side effect that must not run twice can turn it off.
        [switch]$NoRetryTransient
    )

    if (-not $NoRetryTransient) {
        $hostForRetry = $HostAlias
        $scriptForRetry = $ScriptText
        return Invoke-TmWithTransientRetry -Context "ssh $HostAlias bash -s" -Action {
            # A failed probe may have cached the gitbash fallback; re-probe native on the retry.
            $script:TmRemoteTransportCache.Remove($hostForRetry)
            Invoke-TmSshScript -HostAlias $hostForRetry -ScriptText $scriptForRetry -NoRetryTransient
        }
    }

    $normalizedScriptText = ($ScriptText -replace "`r`n", "`n") -replace "`r", "`n"
    $transport = Get-TmRemoteTransport -HostAlias $HostAlias
    if ($transport -eq "native") {
        $sshPath = Get-TmNativeSshPath
        if ([string]::IsNullOrWhiteSpace($sshPath)) {
            throw "ssh.exe was not found."
        }
        $process = [Diagnostics.Process]::new()
        $process.StartInfo = [Diagnostics.ProcessStartInfo]::new()
        $process.StartInfo.FileName = $sshPath
        foreach ($sshOption in (Get-TmSshOptionArguments)) {
            [void]$process.StartInfo.ArgumentList.Add($sshOption)
        }
        [void]$process.StartInfo.ArgumentList.Add($HostAlias)
        [void]$process.StartInfo.ArgumentList.Add("bash -s")
        $process.StartInfo.RedirectStandardInput = $true
        $process.StartInfo.RedirectStandardOutput = $true
        $process.StartInfo.RedirectStandardError = $true
        $process.StartInfo.UseShellExecute = $false

        $started = $false
        try {
            $started = $process.Start()
            $process.StandardInput.Write($normalizedScriptText)
            $process.StandardInput.Close()
            $stdout = $process.StandardOutput.ReadToEnd()
            $stderr = $process.StandardError.ReadToEnd()
            $process.WaitForExit()
            $exitCode = $process.ExitCode
        } catch {
            if ($started -and -not $process.HasExited) {
                $process.Kill()
            }
            throw
        }
        $output = @()
        if (-not [string]::IsNullOrEmpty($stdout)) {
            $output += $stdout.TrimEnd()
        }
        if (-not [string]::IsNullOrEmpty($stderr)) {
            $output += $stderr.TrimEnd()
        }
        Assert-TmRemoteCommandSucceeded -ExitCode $exitCode -Context "ssh $HostAlias bash -s" -Output $output
        return $output
    }

    $inputPath = Join-Path $env:TEMP ("tm-remote-stdin-{0}.sh" -f ([guid]::NewGuid().ToString("N")))
    try {
        [IO.File]::WriteAllText($inputPath, $normalizedScriptText, [Text.Encoding]::ASCII)
        $gitInputPath = ConvertTo-TmGitBashPath -PathValue $inputPath
        $scriptBody = @(
            "set -euo pipefail"
            ("ssh {0} 'bash -s' < {1}" -f (ConvertTo-TmBashSingleQuotedValue $HostAlias), (ConvertTo-TmBashSingleQuotedValue $gitInputPath))
        ) -join "`n"
        return Invoke-TmGitBashWrapper -ScriptBody $scriptBody
    } finally {
        Remove-Item -LiteralPath $inputPath -Force -ErrorAction SilentlyContinue
    }
}

function Invoke-TmScpUpload {
    param(
        [string]$HostAlias,
        [string]$LocalPath,
        [string]$RemotePath,
        [switch]$Recursive,
        [switch]$NoRetryTransient
    )

    if (-not $NoRetryTransient) {
        $hostForRetry = $HostAlias
        $localForRetry = $LocalPath
        $remoteForRetry = $RemotePath
        $recursiveForRetry = $Recursive
        return Invoke-TmWithTransientRetry -Context "scp upload to $HostAlias" -Action {
            $script:TmRemoteTransportCache.Remove($hostForRetry)
            Invoke-TmScpUpload -HostAlias $hostForRetry -LocalPath $localForRetry -RemotePath $remoteForRetry -Recursive:$recursiveForRetry -NoRetryTransient
        }
    }

    $transport = Get-TmRemoteTransport -HostAlias $HostAlias
    $remoteSpec = "{0}:{1}" -f $HostAlias, $RemotePath

    if ($transport -eq "native") {
        $scpPath = Get-TmNativeScpPath
        if ([string]::IsNullOrWhiteSpace($scpPath)) {
            throw "scp.exe was not found."
        }

        $arguments = @()
        if ($Recursive) {
            $arguments += "-r"
        }
        $arguments += @($LocalPath, $remoteSpec)
        return Invoke-TmExternalCommand -FilePath $scpPath -ArgumentList $arguments -Context "scp upload to $remoteSpec"
    }

    $gitLocalPath = ConvertTo-TmGitBashPath -PathValue $LocalPath
    $commandParts = @("scp")
    if ($Recursive) {
        $commandParts += "-r"
    }
    $commandParts += @(
        (ConvertTo-TmBashSingleQuotedValue $gitLocalPath),
        (ConvertTo-TmBashSingleQuotedValue $remoteSpec)
    )
    $scriptBody = @(
        "set -euo pipefail"
        ($commandParts -join " ")
    ) -join "`n"
    return Invoke-TmGitBashWrapper -ScriptBody $scriptBody
}

function Invoke-TmScpDownload {
    param(
        [string]$HostAlias,
        [string]$RemotePath,
        [string]$LocalPath,
        [switch]$Recursive,
        [switch]$NoRetryTransient
    )

    if (-not $NoRetryTransient) {
        $hostForRetry = $HostAlias
        $remoteForRetry = $RemotePath
        $localForRetry = $LocalPath
        $recursiveForRetry = $Recursive
        return Invoke-TmWithTransientRetry -Context "scp download from $HostAlias" -Action {
            $script:TmRemoteTransportCache.Remove($hostForRetry)
            Invoke-TmScpDownload -HostAlias $hostForRetry -RemotePath $remoteForRetry -LocalPath $localForRetry -Recursive:$recursiveForRetry -NoRetryTransient
        }
    }

    $transport = Get-TmRemoteTransport -HostAlias $HostAlias
    $remoteSpec = "{0}:{1}" -f $HostAlias, $RemotePath

    if ($transport -eq "native") {
        $scpPath = Get-TmNativeScpPath
        if ([string]::IsNullOrWhiteSpace($scpPath)) {
            throw "scp.exe was not found."
        }

        $arguments = @()
        if ($Recursive) {
            $arguments += "-r"
        }
        $arguments += @($remoteSpec, $LocalPath)
        return Invoke-TmExternalCommand -FilePath $scpPath -ArgumentList $arguments -Context "scp download from $remoteSpec"
    }

    $gitLocalPath = ConvertTo-TmGitBashPath -PathValue $LocalPath
    $commandParts = @("scp")
    if ($Recursive) {
        $commandParts += "-r"
    }
    $commandParts += @(
        (ConvertTo-TmBashSingleQuotedValue $remoteSpec),
        (ConvertTo-TmBashSingleQuotedValue $gitLocalPath)
    )
    $scriptBody = @(
        "set -euo pipefail"
        ($commandParts -join " ")
    ) -join "`n"
    return Invoke-TmGitBashWrapper -ScriptBody $scriptBody
}
