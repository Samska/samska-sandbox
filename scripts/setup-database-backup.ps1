# One-time setup of the daily database backup (SS-121). Run it in PowerShell on the owner's own computer,
# signed in to the GitHub CLI (gh) and the Railway CLI. It never prints the database address.
#
#   1. makes an age key pair in Documents\samska-backup-key.txt (the PRIVATE key stays on this computer),
#   2. stores the PUBLIC key as the repository variable BACKUP_AGE_PUBLIC_KEY,
#   3. copies the production database's public address from Railway straight into the repository secret
#      BACKUP_DATABASE_URL.
#
# See docs/OPERATIONS.md, Automatic daily backup.
$ErrorActionPreference = 'Stop'
$repo = 'Samska/samska-sandbox'
$workspace = "Samuel Andrade's Projects"   # the Railway workspace that holds the samska-store project
$keyFile = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'samska-backup-key.txt'

foreach ($tool in 'gh', 'railway') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { throw "$tool is not installed or not on PATH." }
}
gh auth status 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'gh is not signed in: run "gh auth login".' }

function Find-AgeTool([string]$name) {
    $found = Get-Command $name -ErrorAction SilentlyContinue
    if ($found) { return $found.Source }
    $root = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'
    Get-ChildItem $root -Recurse -Filter "$name.exe" -ErrorAction SilentlyContinue |
        Select-Object -First 1 -ExpandProperty FullName
}

$keygen = Find-AgeTool 'age-keygen'
if (-not $keygen) {
    winget install --id FiloSottile.age --exact --accept-source-agreements --accept-package-agreements
    $keygen = Find-AgeTool 'age-keygen'
}
if (-not $keygen) { throw 'age-keygen was not found. Install age (winget install FiloSottile.age) and run this again.' }

# Running the script again keeps the key it already made, so a failed run can simply be repeated.
$ErrorActionPreference = 'Continue'
if (-not (Test-Path $keyFile)) { & $keygen -o $keyFile 2>&1 | Out-Null }
$public = (& $keygen -y $keyFile 2>$null | Select-Object -First 1)
$ErrorActionPreference = 'Stop'
if (-not $public -or -not $public.StartsWith('age1')) { throw 'Could not make the age key pair.' }

gh variable set BACKUP_AGE_PUBLIC_KEY --repo $repo --body $public
if ($LASTEXITCODE -ne 0) { throw 'Could not set the repository variable.' }

Push-Location $env:TEMP
try {
    railway link --workspace $workspace --project samska-store --environment production 2>&1 | Out-Null
    $vars = railway variables --service Postgres --environment production --kv
} finally { Pop-Location }
function Get-Var([string]$name) {
    $hit = $vars | Where-Object { $_ -like "$name=*" } | Select-Object -First 1
    if ($hit) { return $hit.Substring($name.Length + 1).Trim() }
}
# Railway does not always create DATABASE_PUBLIC_URL. The database needs its TCP Proxy turned on
# (Railway, Postgres, Settings, Networking, port 5432); the address is then built from the variables it sets.
$url = Get-Var 'DATABASE_PUBLIC_URL'
if (-not $url) {
    $domain = Get-Var 'RAILWAY_TCP_PROXY_DOMAIN'; $port = Get-Var 'RAILWAY_TCP_PROXY_PORT'
    $dbUser = Get-Var 'PGUSER'; $dbPassword = Get-Var 'POSTGRES_PASSWORD'; $dbName = Get-Var 'PGDATABASE'
    if (-not ($domain -and $port -and $dbUser -and $dbPassword -and $dbName)) {
        throw 'The production Postgres has no public address. Turn on its TCP Proxy (port 5432) in Railway and run this again.'
    }
    $url = "postgresql://${dbUser}:${dbPassword}@${domain}:${port}/${dbName}"
}
gh secret set BACKUP_DATABASE_URL --repo $repo --body $url
if ($LASTEXITCODE -ne 0) { throw 'Could not set the repository secret.' }

Write-Host ''
Write-Host 'Done. The repository now has the secret BACKUP_DATABASE_URL and the variable BACKUP_AGE_PUBLIC_KEY.'
Write-Host "Public key:  $public"
Write-Host "PRIVATE key: $keyFile"
Write-Host 'Copy the private key file into your password manager now. Without it no backup can be restored. Never commit it or paste it anywhere.'
