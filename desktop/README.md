# H3 Vault Windows `.exe` 打包说明

已为本项目配置完整的 Electron 桌面端打包环境，会同时生成两个文件：

- `H3-Vault-Setup-1.0.0.exe`（标准安装版，带桌面快捷方式和开始菜单图标）
- `H3-Vault-Portable-1.0.0.exe`（绿色便携版，双击即用，无需安装）

## 方式一：本地 Windows 一键打包

1. 确保电脑已安装 **Node.js LTS**（https://nodejs.org/）。
2. 将本项目代码下载到本地并解压。
3. 双击根目录的 **`build-exe.bat`**，等待完成后会自动打开 `desktop\release\` 文件夹，里面就是 `.exe`。

## 方式二：免本地环境云端打包（GitHub Actions）

1. 将本项目导出 / 同步到你的 GitHub 仓库。
2. 打开仓库的 **Actions** 标签页，运行 **Build Windows EXE** 工作流（首次推送到 `main` 分支也会自动触发）。
3. 等待构建完成后，在页面底部的 **Artifacts** 中下载 `H3-Vault-Windows-EXE` 压缩包，解压即可得到 `.exe`。

## 说明

- `.exe` 启动时会在本机回环地址 `127.0.0.1:17380` 托管本地静态页面（不会联网上传数据），确保 `IndexedDB` 缓存和「直连本地文件夹」权限在每次重启后都能稳定保留。
- 如果 `17380` 端口被其他程序占用，会自动回退到空闲端口。
