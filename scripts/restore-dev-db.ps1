# SmartWater ERP — Local Development/Test Database Restore Script
# Guarded: Refuses to operate on production database names.

param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [string]$DatabaseName = "smartwater_test"
)

if ($DatabaseName -match "prod") {
    Write-Error "BLOCKED: Refusing to restore into production database ($DatabaseName)."
    exit 1
}

if (-not (Test-Path $BackupFile)) {
    Write-Error "Backup file not found: $BackupFile"
    exit 1
}

Write-Host "Restoring $BackupFile into $DatabaseName on container smartwater-mysql ..."
Get-Content -Raw $BackupFile | docker exec -i smartwater-mysql sh -c "mysql -uroot -p`"`$MYSQL_ROOT_PASSWORD`" $DatabaseName"

if ($LASTEXITCODE -ne 0) {
    Write-Error "Restore failed with exit code $LASTEXITCODE"
    exit $LASTEXITCODE
}

Write-Host "Restore completed successfully into $DatabaseName"
