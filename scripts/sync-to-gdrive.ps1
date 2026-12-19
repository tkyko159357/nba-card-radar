<#
.SYNOPSIS
    一键将本地 nba-card-radar 项目安全同步到 Google Drive（自动排除 .git 防止多端冲突损坏仓库）
.EXAMPLE
    .\scripts\sync-to-gdrive.ps1
    .\scripts\sync-to-gdrive.ps1 -TargetDir "G:\我的云端硬盘\nba-card-radar"
#>
param(
    [string]$TargetDir = "G:\我的云端硬盘\nba-card-radar"
)

$SourceDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

if (-not (Test-Path "G:\")) {
    Write-Host "[错误] 未检测到 G:\ Google Drive 盘符，请先确认已启动 Google Drive 桌面版，或通过 -TargetDir 指定目录。" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path $TargetDir)) {
    New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
}

Write-Host "正在同步项目到 Google Drive..." -ForegroundColor Cyan
Write-Host "  源目录: $SourceDir"
Write-Host "  目标地: $TargetDir"

# 使用 robocopy 镜像同步，排除 .git 与临时缓存文件
robocopy $SourceDir $TargetDir /MIR /XD .git __pycache__ node_modules /XF .env secrets.json *.log /NFL /NDL /NJH /NJS /NC /NS

# robocopy 返回码 0-7 均表示成功
if ($LASTEXITCODE -le 7) {
    Write-Host "[成功] 已同步至 Google Drive：$TargetDir" -ForegroundColor Green
    exit 0
} else {
    Write-Host "[失败] robocopy 退出码：$LASTEXITCODE" -ForegroundColor Red
    exit $LASTEXITCODE
}
