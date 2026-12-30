## 📢 版本概述

本次全量复核上游 142 条开放 Issue，并补充数据分区损坏、快照操作锁超时、ADB 离线与模拟器快速失败的启动诊断，同时完善快照锁清理。现有应用、存档、设置与 Windows / Linux 发行方式不变。

## 🔧 改进与优化

- **数据分区损坏诊断**：日志出现 `dm-verity ... corrupted` 或 `device-mapper: verity ... corrupted` 时识别为数据分区校验失败，提示先备份、再重置安卓数据；正常的 `androidboot.veritymode=enforcing` 不会误报。
- **快照操作锁超时诊断**：识别 `A snapshot operation for ... is pending and timeout has expired`，不再归为未知错误或快照损坏；提示检查占用同一 AVD 的进程以及 exFAT、网络盘、同步盘等不支持锁的目录。
- **ADB 离线诊断**：日志出现 `device offline`、adbd 拒绝连接或 `adb 连接异常` 时，提示退出其他模拟器、备份后重置安卓数据并导出报告。
- **快速失败诊断**：模拟器以 `0xC0000409`（3221226505 / `STATUS_STACK_BUFFER_OVERRUN`）退出时给出单独分类，不武断归因显卡。
- **快照锁清理**：运行时清理清单覆盖模拟器实际使用的 `snapshot.lock.lock`，启动前清理顶层与目录型锁文件，但不删除快照数据。
- **上游全量审计**：逐条分类 142 条开放 Issue（60 条已有代码/测试覆盖、37 条部分覆盖或待复验、35 条平台/功能边界、10 条信息不足或应用/硬件特异）；详情见仓库 `docs/UPSTREAM-ISSUES-AUDIT.md`。

## 🐛 问题修复

- **快照锁残留导致无法启动**：补充清理 `snapshot.lock.lock`，覆盖“快照操作锁超时”的已知残留锁路径；若锁仍被其他进程或文件系统占用，本版会给出明确诊断与处理顺序，不宣称彻底根治。
- **启动失败诊断落入未知**：为 `dm-verity` 数据损坏、ADB 离线、快照锁超时与 `0xC0000409` 增加可执行提示。

## 🔒 安全与兼容性

- 不新增或删除依赖；继续使用 Ed25519 签名更新清单与资产 SHA-256 校验，旧版客户端可通过现有更新元数据收到 v0.12.6 提示。
- 新增诊断不会自动删除用户数据或重建 AVD；重置安卓数据仍需用户在界面确认。
- 配置格式、安装形态、数据目录保持不变。

## 📦 下载与安装

| 文件名 | 平台 / 架构 | 说明 |
|---|---|---|
| `ApkStart-0.12.6-Setup.exe` | Windows x64 | 在线安装版 |
| `ApkStart-v0.12.6-win64-portable.zip` | Windows x64 | 便携版 |
| `ApkStart-0.12.6-x86_64.AppImage` | Linux x86_64 | 便携版 |
| `ApkStart-0.12.6-amd64.deb` | Linux x86_64 | Debian / Ubuntu 安装包 |

- 首次安装：从本 Release 下载对应平台文件；Linux 首次启动按需获取 Android 运行时。
- 已安装用户：在「设置 → 软件更新」检查并按提示升级；同平台、同安装形态支持覆盖升级。

## 🔄 升级与数据迁移

- **兼容性**：可由当前受支持的 Windows / Linux 版本直接更新；更新器按签名清单校验版本和资产。
- **配置和数据**：无需迁移；已安装应用、AVD、运行时和用户设置保留在原数据目录。
- **回退方式**：可从历史 Release 获取旧安装包；回退前建议先备份应用数据和设置。

## 🧪 验证结果

- 本地完整 `npm test`：退出码 0；`node test/auto-test.js` 118 项通过、`node --test test/runtime-data-safety-test.js` 89 项通过，包含新增诊断与锁清理回归。PowerShell 受本机执行策略限制的脚本用例按原样跳过，未计为通过。
- Windows / Linux 构建、Electron UI 与 Release 资产/签名核验：以本次 GitHub Actions 发布流水线的最终结果为准。
- 依赖安全：本轮未改依赖；GitHub Dependabot、Code Scanning、Secret Scanning 开放告警均为 0。本机 `npm audit` 因访问 registry 的 TLS 连接未完成，本次不据此宣称审计结果。
- 未在报告者设备复验 #175、#196、#212、#213、#219 或本仓库 #46；#204 粘贴与 #205 定位仍属 Android/模拟器能力边界，未在本版修复。

## ⚠️ 已知问题

- `snapshot.lock.lock` 清理只覆盖可写 AVD 顶层锁；若目录位于 exFAT、网络盘、同步盘或仍被其他模拟器占用，需先移到本地可写磁盘或退出占用进程。
- 数据分区校验失败时不会自动清除用户数据，需先备份并由用户确认重置安卓数据。
- 本仓库 Issue #46（无硬件加速的 TCG 环境访问冲突）保持开放，等待现场日志与设备信息。

## 🙏 致谢

感谢上游 `RoutineMiku/apkstart` 社区报告者提供的现场日志与复现信息。

---

**项目地址：** https://github.com/yuchen0x1/apkstart  
**问题反馈：** https://github.com/yuchen0x1/apkstart/issues  
**版本下载：** https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.6
