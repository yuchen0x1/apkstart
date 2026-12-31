## 📢 版本概述

本次修复无硬件加速时启动失败的根因：Android Emulator 37.x 官方已移除纯软件模拟（TCG），但旧版本仍会强制关闭硬件加速重试，导致模拟器在开机瞬间崩溃（`0xC0000005`）。同时修正默认运行时下载逻辑，不再给新安装用户装 Canary 测试版，只安装官方稳定版。

## 🐛 问题修复

- **无硬件加速时模拟器闪退（Issue #46）**：37.x 运行时不再以 `-accel off` + `ANDROID_I_WANT_MY_TCG=yes` 强制软件模拟，也不再轮换注定同码崩溃的 GPU 后端。检测不到可用加速器时，直接给出「需要硬件加速」诊断，并在「设置 → 性能与资源」提供「一键开启硬件加速」。
- **默认装到 Canary 测试版**：旧逻辑取 SDK 索引里排在第一位的 emulator 包，而 Canary 37.4.5 排在稳定版 37.3.10 之前（#46 报告的运行时正是 Canary 37.4.4）。现在只选择官方稳定通道（`channel-0`）中版本最高的归档，没有稳定版时落回固定稳定版地址。

## 🔧 改进与优化

- **重装为稳定版运行时**：启动失败修复方案新增「重装为稳定版运行时」，确认后约 450 MB，仅重装模拟器运行时，不改动已安装应用、存档和设置。
- **诊断说明更新**：无硬件加速与 TCG 崩溃的诊断文案明确说明 37.x 已不支持纯软件模拟，提示当前为测试版时可重装为官方稳定版再试。

## 🔒 安全与兼容性

- 不新增或删除依赖；继续使用 Ed25519 签名更新清单与资产 SHA-256 校验，旧版客户端可通过现有更新元数据收到 v0.12.7 提示。
- 不改变应用数据、AVD、配置格式与安装形态；36.x 及更早运行时的软件模拟兜底行为保持不变。

## 📦 下载与安装

| 文件名 | 平台 / 架构 | 说明 |
|---|---|---|
| `ApkStart-0.12.7-Setup.exe` | Windows x64 | 在线安装版 |
| `ApkStart-v0.12.7-win64-portable.zip` | Windows x64 | 便携版 |
| `ApkStart-0.12.7-x86_64.AppImage` | Linux x86_64 | 便携版 |
| `ApkStart-0.12.7-amd64.deb` | Linux x86_64 | Debian / Ubuntu 安装包 |

- 首次安装：从本 Release 下载对应平台文件；Linux 首次启动按需获取 Android 运行时。
- 已安装用户：在「设置 → 软件更新」检查并按提示升级；同平台、同安装形态支持覆盖升级。

## 🔄 升级与数据迁移

- **兼容性**：可由当前受支持的 Windows / Linux 版本直接更新；更新器按签名清单校验版本和资产。
- **配置和数据**：无需迁移；已安装应用、AVD、运行时和用户设置保留在原数据目录。
- **回退方式**：可从历史 Release 获取旧安装包；回退前建议先备份应用数据和设置。

## 🧪 验证结果

- 本机复现（Windows 11、AMD Ryzen 9 8945HX、WHPX 可用）：官方 emulator 37.4.5（Canary）与 37.3.10（stable）在强制 TCG 下，所有测试的 GPU 后端、核数与开关选项均在 `androidboot.veritymode=enforcing` 后立即以 3221225477 退出；37.4.5 崩溃转储显示 qemu 空指针解引用。
- 本地完整 `npm test`：退出码 0，包含 37.x 不再产生 `-accel off` 档、稳定版选择逻辑与修复方案回归；PowerShell 受本机执行策略限制的脚本用例按原样跳过，未计为通过。
- Windows / Linux 构建、Electron UI 与 Release 资产/签名核验：以本次 GitHub Actions 发布流水线的最终结果为准。
- 未在 Issue #46 报告者的 Windows 10 / i5-6500（未启用硬件加速）环境复验；本版不宣称纯软件模拟可用。

## ⚠️ 已知问题

- Android Emulator 37.x 在无硬件加速时仍无法启动；请重启进入 BIOS 开启 Intel VT-x / AMD SVM，并在 ApkStart「设置 → 性能与资源」使用「一键开启硬件加速」安装 WHPX 或 AEHD 后重启电脑。

## 🙏 致谢

感谢 Issue #46 自动上报提供的运行时版本与环境信息。

---

**项目地址：** https://github.com/yuchen0x1/apkstart  
**问题反馈：** https://github.com/yuchen0x1/apkstart/issues  
**版本下载：** https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.7
