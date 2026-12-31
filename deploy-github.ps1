param([switch]$Resume)

# Run from any directory in an ordinary PowerShell signed into the GitHub CLI.
# Only these specific source files can be published. No training exports,
# credentials, or private dataset are read by this script.
$ErrorActionPreference = 'Stop'
$appName = 'training-2027'
$dataName = 'training-2027-data'
$appDescription = 'Training 2027 static tracker application'
$dataDescription = 'Private synchronized Training 2027 data'
$publicFiles = @('index.html', 'sync.js', '.nojekyll', '.gitignore', 'README.md', 'PAGES.md',
  'weekly-review.md', 'serve.py', 'tests/smoke_test.py', 'tests/sync_test.js', 'deploy-github.ps1')

function Invoke-Gh {
    param([string[]]$Arguments, [string]$Json, [switch]$Allow404)
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        if ($PSBoundParameters.ContainsKey('Json')) {
            $result = $Json | & gh @Arguments --input - 2>&1
        } else {
            $result = & gh @Arguments 2>&1
        }
        $code = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previous
    }
    $output = ($result | Out-String).Trim()
    if ($code -ne 0) {
        if ($Allow404 -and $output -match '(HTTP 404|404 Not Found)') { return $null }
        throw "GitHub CLI request failed: $output"
    }
    return $output
}

function Get-Repo {
    param([string]$FullName)
    $raw = Invoke-Gh -Arguments @('api', "repos/$FullName") -Allow404
    if ($null -eq $raw) { return $null }
    return ($raw | ConvertFrom-Json)
}

function Ensure-Repo {
    param([string]$FullName, [bool]$Private, [string]$Description)
    $repo = Get-Repo $FullName
    if ($null -ne $repo) {
        if (-not $Resume) { throw "Repository $FullName already exists. Inspect it before using -Resume." }
        if ($repo.description -ne $Description) { throw "Repository $FullName has an unexpected description; refusing to modify it." }
    } else {
        $visibility = if ($Private) { '--private' } else { '--public' }
        Invoke-Gh -Arguments @('repo', 'create', $FullName, $visibility, '--add-readme', '--description', $Description) | Out-Host
        $repo = Get-Repo $FullName
    }
    if ($null -eq $repo -or [bool]$repo.private -ne $Private -or $repo.full_name -ine $FullName) {
        throw "Repository $FullName failed identity or visibility verification."
    }
    return $repo
}

$owner = Invoke-Gh -Arguments @('api','user','--jq','.login')
if ($owner -notmatch '^[A-Za-z0-9][A-Za-z0-9-]{0,38}$') {
    throw 'GitHub account could not be verified. Run gh auth login -h github.com first.'
}
foreach ($name in $publicFiles) {
    if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $name) -PathType Leaf)) {
        throw "Missing required source file: $name"
    }
}

Write-Host "Publishing source to PUBLIC $owner/$appName and preparing PRIVATE $owner/$dataName."
Write-Host 'The public code includes the editable starter plan and benchmark values. No workout data or credentials are uploaded.'
$confirmation = Read-Host 'Enter PUBLISH to confirm'
if ($confirmation -cne 'PUBLISH') { throw 'Publication cancelled.' }

# Check both repository names before creating anything.
foreach ($name in @($appName,$dataName)) {
    $existing = Get-Repo "$owner/$name"
    if ($null -ne $existing -and -not $Resume) {
        throw "Repository $owner/$name already exists. Inspect it before using -Resume."
    }
}

$privateRepo = Ensure-Repo "$owner/$dataName" $true $dataDescription
$publicRepo = Ensure-Repo "$owner/$appName" $false $appDescription
$basePath = "repos/$owner/$appName"
$branch = $publicRepo.default_branch
if (-not $branch) { throw 'The public repository has no default branch.' }

foreach ($name in $publicFiles) {
    $file = Join-Path $PSScriptRoot $name
    $path = (($name -split '/') | ForEach-Object {[uri]::EscapeDataString($_)}) -join '/'
    $endpoint = "$basePath/contents/$path"
    $priorRaw = Invoke-Gh -Arguments @('api',$endpoint,'-f',"ref=$branch",'--method','GET') -Allow404
    $body = @{
        message = "Publish $name"
        content = [Convert]::ToBase64String([IO.File]::ReadAllBytes($file))
        branch = $branch
    }
    if ($null -ne $priorRaw) {
        $prior = $priorRaw | ConvertFrom-Json
        if ($prior.type -ne 'file' -or -not $prior.sha) { throw "Unexpected remote file: $name" }
        if (($prior.content -replace '\s','') -eq $body.content) {
            Write-Host "Unchanged: $name"
            continue
        }
        $body.sha = $prior.sha
    }
    Invoke-Gh -Arguments @('api','--method','PUT',$endpoint) -Json ($body | ConvertTo-Json -Compress) | Out-Null
    Write-Host "Published: $name"
}

$pagesRaw = Invoke-Gh -Arguments @('api',"$basePath/pages") -Allow404
if ($null -eq $pagesRaw) {
    $source = @{source=@{branch=$branch;path='/'}}
    Invoke-Gh -Arguments @('api','--method','POST',"$basePath/pages") -Json ($source | ConvertTo-Json -Depth 4 -Compress) | Out-Null
} else {
    $pages = $pagesRaw | ConvertFrom-Json
    if ($pages.source.branch -ne $branch -or $pages.source.path -ne '/') {
        throw 'Pages is already configured with a different publishing source; inspect its settings before changing it.'
    }
}
$pages = Invoke-Gh -Arguments @('api',"$basePath/pages") | ConvertFrom-Json
Write-Host "Pages URL: $($pages.html_url)"
Write-Host "Private sync repository: $owner/$dataName"
Write-Host 'The Pages build may take a few minutes. Follow PAGES.md to configure a scoped token on each device.'
