param([switch]$Test, [switch]$Live, [switch]$Archive)
$ErrorActionPreference = 'Stop'
if ($Live -and $Archive) { throw 'Choose either -Live or -Archive.' }
if (($Live -or $Archive) -and !$Test) { throw 'Use -Test with -Live or -Archive.' }
Set-Location -LiteralPath $PSScriptRoot
$compiler = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$flags = @('/nologo','/optimize+','/platform:x64','/codepage:65001','/r:System.IO.Compression.dll','/r:System.IO.Compression.FileSystem.dll','/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Web.Extensions.dll')
if ($Test) {
    if (Test-Path -LiteralPath Check.exe) { throw 'Check.exe already exists' }
    try {
        & $compiler @flags /target:exe /main:Checks /out:Check.exe Launcher.cs Checks.cs
        if ($LASTEXITCODE) { throw 'Test build failed' }
        if ($Live) { & .\Check.exe --live } elseif ($Archive) { & .\Check.exe --archive } else { & .\Check.exe }
        if ($LASTEXITCODE) { throw 'Launcher checks failed' }
        node .\vehicles-test.mjs
        if ($LASTEXITCODE) { throw 'Vehicle registry and profile checks failed' }
        node .\rivals-test.mjs
        if ($LASTEXITCODE) { throw 'Opponent and service checks failed' }
        node .\i18n-test.mjs
        if ($LASTEXITCODE) { throw 'Language checks failed' }
        node .\drive-test.mjs
        if ($LASTEXITCODE) { throw 'Driving checks failed' }
        node .\loop-test.mjs
        if ($LASTEXITCODE) { throw 'Audio loop checks failed' }
        node .\mix-test.mjs
        if ($LASTEXITCODE) { throw 'Engine and speech checks failed' }
    } finally { Remove-Item -LiteralPath Check.exe -ErrorAction SilentlyContinue }
    return
}
if (Test-Path -LiteralPath Launcher.exe) { throw 'Launcher.exe already exists' }
try {
    & $compiler @flags /target:winexe /out:Launcher.exe Launcher.cs
    if ($LASTEXITCODE) { throw 'Launcher build failed' }
    python .\package.py
    if ($LASTEXITCODE) { throw 'Packaging failed' }
} finally { Remove-Item -LiteralPath Launcher.exe -ErrorAction SilentlyContinue }
