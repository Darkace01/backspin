param(
  [string]$Bundle = (Join-Path $PSScriptRoot '..\..\builds\backspin.aab'),
  [string]$Key = (Join-Path $HOME 'backspin-upload.jks'),
  [string]$Out = (Join-Path $PSScriptRoot '..\..\builds\backspin-play.aab')
)
$ErrorActionPreference = 'Stop'

$java = @($env:JAVA_HOME, "$env:ProgramFiles\Android\Android Studio\jbr") |
  Where-Object { $_ -and (Test-Path "$_\bin\jarsigner.exe") } | Select-Object -First 1
if (-not $java) { throw 'No JDK found. Install Android Studio or set JAVA_HOME.' }
if (-not (Test-Path $Bundle)) { throw "No bundle at $Bundle" }

$pass = @()
if ($env:BACKSPIN_KEY_PASSWORD) { $pass = @('-storepass:env', 'BACKSPIN_KEY_PASSWORD') }

if (-not (Test-Path $Key)) {
  Write-Host "Creating your upload key at $Key. Choose a password and keep it safe."
  & "$java\bin\keytool.exe" -genkeypair -keystore $Key -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=Backspin' @pass
  if ($LASTEXITCODE) { throw 'The key was not created.' }
}

$work = "$Out.tmp"
Copy-Item $Bundle $work -Force
try {
  Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
  $zip = [IO.Compression.ZipFile]::Open((Resolve-Path $work).Path, 'Update')
  try {
    @($zip.Entries | Where-Object { $_.FullName -match '^META-INF/([^/]+\.(SF|RSA|DSA|EC)|MANIFEST\.MF)$' }) | ForEach-Object { $_.Delete() }
  } finally { $zip.Dispose() }

  Write-Host 'Signing the bundle. Enter your upload key password if asked.'
  & "$java\bin\jarsigner.exe" -keystore $Key -sigalg SHA256withRSA -digestalg SHA-256 @pass $work upload
  if ($LASTEXITCODE) { throw 'Signing failed. Check the password.' }

  $check = (& "$java\bin\jarsigner.exe" -verify $work) -join "`n"
  if ($check -notmatch 'jar verified') { throw "The signature did not verify.`n$check" }
  Move-Item $work $Out -Force
} finally {
  if (Test-Path $work) { Remove-Item $work }
}
Write-Host "Ready for the Play Store: $((Resolve-Path $Out).Path)"
