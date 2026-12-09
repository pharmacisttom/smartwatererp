# SmartWater ERP — Local Development Database Backup Script
# Guarded: Refuses to operate on production database names.

param(
    [string]$DatabaseName = "smartwater_dev",
    [string]$OutputDir = "$PSScriptRoot\..\tmp\backups"
)

if ($DatabaseName -match "prod") {
    Write-Error "BLOCKED: Refusing to run dev backup script against production database ($DatabaseName)."
    exit 1
}

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $OutputDir "${DatabaseName}_${timestamp}.sql"

Write-Host "Backing up $DatabaseName from container smartwater-mysql to $outFile ..."
docker exec smartwater-mysql sh -c "mysqldump -uroot -p`"`$MYSQL_ROOT_PASSWORD`" --single-transaction --routines --triggers $DatabaseName" > $outFile

if ($LASTEXITCODE -ne 0) {
    Write-Error "Backup failed with exit code $LASTEXITCODE"
    exit $LASTEXITCODE
}

Write-Host "Backup completed: $outFile"
