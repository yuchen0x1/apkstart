## 📢 版本概述

本次修复开发与打包依赖中已公开的安全漏洞，并将 Electron 更新至 45.8.2。ApkStart 用户数据格式、安装形态及 Windows / Linux 支持范围不变；既有安装用户可通过应用内「设置 → 软件更新」收到签名更新提示。

## 🔧 改进与优化

- **Electron 45.8.2**：合并 Dependabot PR #43；该版本更新通过 Windows Node 22 / 24、Linux Node 22、Electron UI fixture 与 CodeQL 检查。
- **依赖安全**：修复构建工具链中的 `tar` 高危解包问题和 `semver` 范围解析 ReDoS 问题。两个依赖不属于 ApkStart 的应用运行时功能。
- **仓库维护**：删除每周只读分支审计工作流 `branch-governance.yml`（仅写运行摘要、不执行清理动作）；CI、UI 夹具、CodeQL、依赖审查与发布工作流保持不变。

## 🔒 安全与兼容性

- `tar` 从 `7.5.23` 固定到 `8.2.3`；`semver` 7 更新到 `7.8.6`。本项目要求 Node.js ≥22.12.0，两个修复版本均满足构建环境要求。
- 配置、已安装应用、AVD、系统镜像和用户数据无需迁移。更新清单继续使用内置 Ed25519 公钥验签与资产 SHA-256 校验。
- Windows 安装版和便携版、Linux AppImage 与 deb 的发行方式不变。

## 📦 下载与安装

| 文件名 | 平台 / 架构 | 说明 |
|---|---|---|
| `ApkStart-0.12.4-Setup.exe` | Windows x64 | 在线安装版 |
| `ApkStart-v0.12.4-win64-portable.zip` | Windows x64 | 便携版 |
| `ApkStart-0.12.4-x86_64.AppImage` | Linux x86_64 | 便携版 |
| `ApkStart-0.12.4-amd64.deb` | Linux x86_64 | Debian / Ubuntu 安装包 |

- 首次安装：从本 Release 下载对应平台文件；Linux 首次启动按需获取 Android 运行时。
- 已安装用户：在「设置 → 软件更新」检查并按提示更新；同平台、同安装形态支持覆盖升级。

## 🔄 升级与数据迁移

- **兼容性**：可由当前 Windows / Linux 版本直接更新；更新器使用签名清单校验版本和资产。
- **配置和数据**：无需迁移；已安装应用、AVD、运行时和用户设置保持在原数据目录。
- **回退方式**：可从历史 Release 获取旧安装包；回退前建议先备份应用数据和设置。

## 🧪 验证结果

- `npm audit`：0 个漏洞。
- 本版本完整测试、Windows / Linux 构建和发布资产核验：以本次 GitHub Release 工作流最终结果为准。
- Issue #46 所述 TCG 访问冲突未能在本环境复现；没有把该现场归因到单一代码路径。

---

**项目地址：** https://github.com/yuchen0x1/apkstart  
**问题反馈：** https://github.com/yuchen0x1/apkstart/issues  
**版本下载：** https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.4
