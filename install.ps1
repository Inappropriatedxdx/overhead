$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$repo = 'Inappropriatedxdx/overhead'
$italian = (Get-UICulture).TwoLetterISOLanguageName -eq 'it'
function Say($english, $italiano) { Write-Host $(if ($italian) { $italiano } else { $english }) }

if (-not [Environment]::Is64BitOperatingSystem -or [Environment]::OSVersion.Version.Major -lt 10) {
    Say 'Overhead needs 64-bit Windows 10 or 11.' 'Overhead richiede Windows 10 o 11 a 64 bit.'
    return
}

$from = if ($env:OVERHEAD_VERSION) { "https://github.com/$repo/releases/download/v$($env:OVERHEAD_VERSION.TrimStart('v'))" } else { "https://github.com/$repo/releases/latest/download" }
$folder = Join-Path ([IO.Path]::GetTempPath()) "overhead-$([Guid]::NewGuid().ToString('N'))"
$null = New-Item -ItemType Directory -Path $folder

try {
    $setup = Join-Path $folder 'Overhead-Setup.exe'
    Say 'Downloading Overhead...' 'Scarico Overhead...'
    Invoke-WebRequest "$from/Overhead-Setup.exe" -OutFile $setup -UseBasicParsing
    Invoke-WebRequest "$from/SHA256.txt" -OutFile "$folder\SHA256.txt" -UseBasicParsing

    $expected = ((Get-Content "$folder\SHA256.txt" -Raw).Trim() -split '\s+')[0]
    $actual = (Get-FileHash $setup -Algorithm SHA256).Hash
    if ($expected -ne $actual) {
        throw $(if ($italian) { "Il file scaricato $([char]0xE8) danneggiato. Non ho installato niente." } else { 'The download is damaged. Nothing was installed.' })
    }

    if ($env:OVERHEAD_SILENT) {
        $run = Start-Process $setup -ArgumentList '/S' -Wait -PassThru
        if ($run.ExitCode -ne 0) { throw "Setup: $($run.ExitCode)" }
        Say 'Overhead is installed. You find it in the Start menu.' "Overhead $([char]0xE8) installato. Lo trovi nel menu Start."
    } else {
        Say 'Opening the setup window.' 'Apro la finestra di installazione.'
        Start-Process $setup -Wait
    }
} finally {
    Remove-Item $folder -Recurse -Force -ErrorAction SilentlyContinue
}
