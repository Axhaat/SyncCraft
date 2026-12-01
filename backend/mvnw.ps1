# Maven Wrapper PowerShell script
$ErrorActionPreference = "Stop"

$WrapperProperties = Join-Path $PSScriptRoot ".mvn/wrapper/maven-wrapper.properties"
if (Test-Path $WrapperProperties) {
    $distributionUrl = (Get-Content $WrapperProperties | Where-Object { $_ -like "distributionUrl=*" }).Split("=", 2)[1].Trim()
} else {
    $distributionUrl = "https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.9.6/apache-maven-3.9.6-bin.zip"
}

$MavenHome = Join-Path $env:USERPROFILE ".m2/wrapper/dists/apache-maven-3.9.6-bin/apache-maven-3.9.6"
$MvnExe = Join-Path $MavenHome "bin/mvn.cmd"

if (-not (Test-Path $MvnExe)) {
    Write-Host "Downloading Maven distribution from $distributionUrl ..."
    $ZipFile = Join-Path $env:TEMP "apache-maven-3.9.6-bin.zip"
    Invoke-WebRequest -Uri $distributionUrl -OutFile $ZipFile
    $ExtractDir = Join-Path $env:USERPROFILE ".m2/wrapper/dists/apache-maven-3.9.6-bin"
    New-Item -ItemType Directory -Force -Path $ExtractDir | Out-Null
    Expand-Archive -Path $ZipFile -DestinationPath $ExtractDir -Force
    Remove-Item $ZipFile -Force
}

& $MvnExe $args
