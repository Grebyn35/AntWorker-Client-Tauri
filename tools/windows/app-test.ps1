# Runs the app tests on Windows, as `just app-test` does: gives them the driver of the WebView2 that
# the machine runs, and lets that driver reach the window of the app that they start.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
# The modules of this PowerShell, where a newer one that started the task gives its own.
$env:PSModulePath = [Environment]::GetEnvironmentVariable('PSModulePath', 'Machine')

# The version of the WebView2 that the machine runs, whose driver opens a session with no other.
$client = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
$version = 'HKLM:\SOFTWARE\WOW6432Node', 'HKLM:\SOFTWARE', 'HKCU:\SOFTWARE' |
    ForEach-Object { (Get-ItemProperty -LiteralPath "$_\$client" -ErrorAction SilentlyContinue).pv } |
    Where-Object { $_ } | Select-Object -First 1
if (-not $version) { throw 'this machine names no version of the WebView2 that it runs' }

$directory = Join-Path $PWD "target\webview-driver\$version"
$driver = Join-Path $directory 'msedgedriver.exe'
if (-not (Test-Path -LiteralPath $driver)) {
    New-Item -ItemType Directory -Force -Path $directory | Out-Null
    $archive = Join-Path $directory 'driver.zip'
    Invoke-WebRequest -UseBasicParsing "https://msedgedriver.microsoft.com/$version/edgedriver_win64.zip" -OutFile $archive
    Expand-Archive -LiteralPath $archive -DestinationPath $directory -Force
    Remove-Item -LiteralPath $archive
}
$signature = Get-AuthenticodeSignature -LiteralPath $driver
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation,') {
    throw "Microsoft didn't sign $driver"
}
$env:WEBVIEW_DRIVER = $driver

# The driver has the webview open a port by a variable of its environment, which WebView2 leaves
# unread in a process that is elevated: there it reads the machine's part of the registry alone.
$identity = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
$elevated = $identity.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$arguments = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
try {
    if ($elevated) {
        if (-not (Test-Path -LiteralPath $arguments)) { New-Item -Path $arguments -Force | Out-Null }
        New-ItemProperty -LiteralPath $arguments -Name 'client.exe' -Value '--remote-debugging-port=0' -Force | Out-Null
    }
    cargo test --locked --package app-tests --test app -- --test-threads=1
    $code = $LASTEXITCODE
} finally {
    if ($elevated) { Remove-ItemProperty -LiteralPath $arguments -Name 'client.exe' -ErrorAction SilentlyContinue }
}
exit $code
