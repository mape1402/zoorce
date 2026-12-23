<#
.SYNOPSIS
Runs the standalone tooltip fixture in an isolated headless Edge profile and retains browser evidence.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$ResultsDirectory,
    [string]$BrowserPath = (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe')
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $BrowserPath -PathType Leaf)) { throw 'The requested browser executable is unavailable.' }
$fixture = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'tooltip-smoke.html')).Path
$results = [System.IO.Path]::GetFullPath($ResultsDirectory)
New-Item -ItemType Directory -Path $results -Force | Out-Null
$runName = 'tooltip-browser-' + [Guid]::NewGuid().ToString('N')
$profile = Join-Path $results ($runName + '-profile')
$domPath = Join-Path $results ($runName + '-dom.html')
$errorPath = Join-Path $results ($runName + '-stderr.log')
$fixtureUrl = [System.Uri]::new($fixture).AbsoluteUri
$arguments = @('--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-component-update', '--window-size=800,600', '--virtual-time-budget=4000', '--dump-dom',
    ('--user-data-dir="' + $profile + '"'), $fixtureUrl)
$process = Start-Process -FilePath $BrowserPath -ArgumentList $arguments -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput $domPath -RedirectStandardError $errorPath
if (-not $process.WaitForExit(45000)) { throw 'Headless browser did not finish; inspect the retained isolated run before retrying.' }
if ($process.ExitCode -ne 0) { throw 'Headless browser failed; inspect the retained stderr evidence.' }
$dom = Get-Content -LiteralPath $domPath -Raw
$match = [regex]::Match($dom, '<pre id="result">([\s\S]*?)</pre>')
if (-not $match.Success) { throw 'The browser did not produce a fixture result.' }
$result = [System.Net.WebUtility]::HtmlDecode($match.Groups[1].Value) | ConvertFrom-Json
if (-not $result.passed -or $null -eq $result.failed) { throw 'The browser result is incomplete.' }
$evidence = [ordered]@{
    browserVersion = (Get-Item -LiteralPath $BrowserPath).VersionInfo.FileVersion
    passed = @($result.passed)
    failed = @($result.failed)
    domPath = $domPath
    stderrPath = $errorPath
    profilePath = $profile
    sourceHashes = @(
        (Join-Path $PSScriptRoot '..\..\src\Zoorce.Web.UI.Foundation\wwwroot\js\zoorce-foundation-tooltips.js'),
        (Join-Path $PSScriptRoot '..\..\src\Zoorce.Web.UI.Foundation\wwwroot\css\zoorce-foundation-tooltip.css'),
        (Join-Path $PSScriptRoot '..\..\src\Zoorce.Web.UI.Layout\wwwroot\js\zoorce-layout.js'), $fixture
    ) | ForEach-Object { [ordered]@{ path=[System.IO.Path]::GetFullPath($_); sha256=(Get-FileHash -LiteralPath $_ -Algorithm SHA256).Hash } }
}
$evidencePath = Join-Path $results ($runName + '-result.json')
$evidence | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $evidencePath -Encoding utf8
[pscustomobject]@{ Passed = @($result.passed).Count; Failed = @($result.failed).Count; EvidencePath = $evidencePath }
if (@($result.failed).Count -ne 0) { throw 'Tooltip browser smoke checks failed; inspect the retained result.' }
