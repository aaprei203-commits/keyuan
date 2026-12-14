@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动【置业澄观 · 房产客户跟进工作台】本地预览服务...
echo 浏览器将自动打开 http://localhost:8090
echo 关闭本窗口即可停止服务。
start "" http://localhost:8090
python -m http.server 8090
pause
