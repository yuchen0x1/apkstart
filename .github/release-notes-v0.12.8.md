## 📢 版本概述

本次升级开发/构建工具链中的 `js-yaml` 依赖，修复 GitHub Dependabot 报告的高危资源耗尽告警（`Uncontrolled Resource Consumption`）。应用运行时、安装包功能与数据格式相对 v0.12.7 没有其他变化。

## 🔒 安全与兼容性

- **js-yaml 拒绝服务修复**：将 `js-yaml` 从 `4.3.2` 升级到 `4.3.3`，修复数组键转换为字符串时未限制长度导致的高危资源耗尽问题。
- 该依赖仅用于开发与构建工具链（`devDependencies` 传递依赖），不会打包进 ApkStart 运行时，不影响应用安装包内的代码路径。
- 不改变应用数据、配置格式与安装形态；继续使用 Ed25519 签名更新清单与资产 SHA-256 校验，旧版客户端可通过现有更新元数据收到 v0.12.8 提示。

## 🐛 问题修复

- 包含 v0.12.7 对 Android Emulator 37.x 强制 TCG 崩溃（Issue #46）的修复：不再强制纯软件模拟、默认只安装官方稳定版运行时，并提供「重装为稳定版运行时」。

## 📦 下载与安装

| 文件名 | 平台 / 架构 | 说明 |
|---|---|---|
| `ApkStart-0.12.8-Setup.exe` | Windows x64 | 在线安装版 |
| `ApkStart-v0.12.8-win64-portable.zip` | Windows x64 | 便携版 |
| `ApkStart-0.12.8-x86_64.AppImage` | Linux x86_64 | 便携版 |
| `ApkStart-0.12.8-amd64.deb` | Linux x86_64 | Debian / Ubuntu 安装包 |

- 首次安装：从本 Release 下载对应平台文件；Linux 首次启动按需获取 Android 运行时。
- 已安装用户：在「设置 → 软件更新」检查并按提示升级；同平台、同安装形态支持覆盖升级。

## 🔄 升级与数据迁移

- **兼容性**：可由当前受支持的 Windows / Linux 版本直接更新；更新器按签名清单校验版本和资产。
- **配置和数据**：无需迁移；已安装应用、AVD、运行时和用户设置保留在原数据目录。
- **回退方式**：可从历史 Release 获取旧安装包；回退前建议先备份应用数据和设置。

## 🧪 验证结果

- 本地完整 `npm test`：退出码 0；仅 `package-lock.json` 一行依赖版本变化，未改应用源码。
- PR 检查：Windows Node 22/24、Linux Node 22 单元测试、Electron UI 双平台夹具、CodeQL 与依赖审查通过。
- Windows / Linux 构建与 Release 资产/签名核验：以本次 GitHub Actions 发布流水线的最终结果为准。

## ⚠️ 已知问题

- 本仓库无已知新增问题；Android Emulator 37.x 在无硬件加速时仍无法启动，需要开启 WHPX / AEHD，详见 v0.12.7 发行说明。

## 🙏 致谢

感谢 GitHub Dependabot 提供的依赖安全更新。

---

**项目地址：** https://github.com/yuchen0x1/apkstart  
**问题反馈：** https://github.com/yuchen0x1/apkstart/issues  
**版本下载：** https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.8
