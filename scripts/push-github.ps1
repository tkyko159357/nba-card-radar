<#
.SYNOPSIS
    一键拉取、提交并推送到 GitHub（支持 GitHub 中转站/镜像地址），并可选自动同步到 Google Drive
.EXAMPLE
    .\scripts\push-github.ps1 -Message "新增邓肯国宝签字监控"
    .\scripts\push-github.ps1 -RemoteUrl "https://你的中转站/用户名/nba-card-radar.git" -Message "首次推送"
#>
param(
    [string]$Message = "chore: update nba card radar",
    [string]$RemoteUrl = "",
    [switch]$AlsoSyncGoogleDrive
)

$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $ProjectDir

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "[提示] 当前电脑尚未安装 Git。" -ForegroundColor Yellow
    Write-Host "请在 PowerShell 运行以下命令一键安装 Git 后重试：" -ForegroundColor Cyan
    Write-Host "  winget install --id Git.Git -e --source winget" -ForegroundColor White
    exit 1
}

if (-not (Test-Path (Join-Path $ProjectDir ".git"))) {
    Write-Host "首次初始化 Git 仓库 (main 分支)..." -ForegroundColor Cyan
    git init -b main
}

if ($RemoteUrl -ne "") {
    $existing = git remote get-url origin 2>$null
    if ($existing) {
        git remote set-url origin $RemoteUrl
    } else {
        git remote add origin $RemoteUrl
    }
    Write-Host "已配置远程仓库 origin => $RemoteUrl" -ForegroundColor Green
}

$origin = git remote get-url origin 2>$null
if (-not $origin) {
    Write-Host "[提示] 尚未绑定 GitHub 远程仓库地址。请带上参数运行：" -ForegroundColor Yellow
    Write-Host '  .\scripts\push-github.ps1 -RemoteUrl "https://你的中转站或github.com/用户名/nba-card-radar.git"' -ForegroundColor White
    exit 1
}

git add -A
$status = git status --porcelain
if ($status) {
    git commit -m $Message
} else {
    Write-Host "工作区无新改动需要提交。" -ForegroundColor Gray
}

Write-Host "正在同步远程最新代码并推送到 $origin ..." -ForegroundColor Cyan
git pull --rebase origin main 2>$null
git push -u origin main

if ($LASTEXITCODE -eq 0) {
    Write-Host "[成功] 代码已推送到 GitHub！" -ForegroundColor Green
    if ($AlsoSyncGoogleDrive) {
        & (Join-Path $PSScriptRoot "sync-to-gdrive.ps1")
    }
} else {
    Write-Host "[失败] 推送失败，请检查中转站地址、网络或 Personal Access Token 权限。" -ForegroundColor Red
}
