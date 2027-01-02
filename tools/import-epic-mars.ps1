# Local-only comparison. Import the original 9780x4890 TTS board PNG, then set EPIC_MARS_PRINT=1 for the comparison build.
param([Parameter(Mandatory)][string]$BoardPng)
$ErrorActionPreference = 'Stop'
$source = (Resolve-Path -LiteralPath $BoardPng).Path
if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne '99521499804B4CA6CE9A349115E61FEC13ABA34B7650BACDDC1EBC0888B75B54') {
    throw 'Expected the original EPIC Mars board PNG from TTS workshop 2954115978.'
}
Add-Type -AssemblyName System.Drawing
$board = [System.Drawing.Bitmap]::FromFile($source)
try {
    $mars = $board.Clone([System.Drawing.Rectangle]::new(2876, 1386, 4020, 2100), $board.PixelFormat)
    try {
        $path = Join-Path $PSScriptRoot '../assets/board/epic-mars-tts.png'
        $mars.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
        Get-Item -LiteralPath $path
    } finally {
        $mars.Dispose()
    }
} finally {
    $board.Dispose()
}
