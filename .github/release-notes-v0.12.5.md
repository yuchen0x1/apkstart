## 📢 版本概述

本次修复 Android `/data` 分区扩容失败、旧 qcow2 覆盖层风险与启动日志误诊问题。现有应用、存档和用户设置继续保留，Windows / Linux 发行方式与更新机制不变。

## 🔧 改进与优化

- **扩容前先检查文件系统**：已有 userdata 与新建 seed 在 `resize2fs` 前统一执行 `e2fsck -fy`；接受干净（0）、已修复（1）和已修复且建议重启（2）的离线检查结果，其他状态码停止启动。
- **加密位恢复更可靠**：已有 userdata 在临时清除 FBE 位后进行扩容，无论 e2fsck 还是扩容失败都会恢复 ENCRYPT 位，不把半成品当作成功。
- **启动诊断更准确**：日志同时出现 `init_user0_failed` 与 `ENOSPC` 时提示安卓 `/data` 分区空间不足或未扩容成功；普通快照名称、加载提示与保存日志不再被误报为快照损坏。

## 🐛 问题修复

- **`/data` 文件系统未扩容**：以前仅依赖 `resize2fs` 失败后再补跑 `e2fsck`，可能留下镜像已变大、ext4 仍为旧容量的状态；现在先检查再扩容，标出修复状态并阻止异常启动。
- **qcow2 覆盖层保护**：当 ext4 容量不足且存在 `userdata-qemu.img.qcow2` 时，不再修改基础镜像、不删除覆盖层，而是明确提示备份后走修复流程，避免破坏已有数据或快照语义。
- **快照诊断误报**：收窄 `SNAPSHOT` 匹配规则，只识别明确的加载失败或损坏文本。

## 🔒 安全与兼容性

- 不新增或删除依赖；继续使用 Ed25519 签名更新清单与资产 SHA-256 校验，旧版客户端可通过现有更新元数据收到 v0.12.5 提示。
- Windows 安装版/便携版与 Linux AppImage/deb 的安装形态、数据目录和配置格式不变。
- 本次没有更改退出清理与进程归属语义；上游 #219 的现场仍缺少版本与环境信息，不能视为已修复。

## 📦 下载与安装

| 文件名 | 平台 / 架构 | 说明 |
|---|---|---|
| `ApkStart-0.12.5-Setup.exe` | Windows x64 | 在线安装版 |
| `ApkStart-v0.12.5-win64-portable.zip` | Windows x64 | 便携版 |
| `ApkStart-0.12.5-x86_64.AppImage` | Linux x86_64 | 便携版 |
| `ApkStart-0.12.5-amd64.deb` | Linux x86_64 | Debian / Ubuntu 安装包 |

- 首次安装：从本 Release 下载对应平台文件；Linux 首次启动按需获取 Android 运行时。
- 已安装用户：在「设置 → 软件更新」检查并按提示升级；同平台、同安装形态支持覆盖升级。

## 🔄 升级与数据迁移

- **兼容性**：可由当前受支持的 Windows / Linux 版本直接更新；更新器按签名清单校验版本和资产。
- **配置和数据**：无需迁移；已安装应用、AVD、运行时和用户设置保留在原数据目录。
- **回退方式**：可从历史 Release 获取旧安装包；回退前建议先备份应用数据和设置。存在容量不足的 qcow2 覆盖层时，本版会停止修改，请先备份，不要手动删除覆盖层。

## 🧪 验证结果

- 本地完整 `npm test`：退出码 0，含新增扩容顺序、e2fsck 失败后数据与 FBE 保留、qcow2 两层不变及诊断回归。PowerShell 受本机执行策略限制的脚本用例按原样跳过，未计为通过。
- Windows / Linux 构建、Electron UI 与 Release 资产/签名核验：以本次 GitHub Actions 发布流水线的最终结果为准。
- 依赖安全：GitHub Dependabot、Code Scanning、Secret Scanning 开放告警均为 0；本机 `npm audit` 因访问 registry 的 TLS 连接未完成，本次不据此宣称审计结果。
- 未在报告者所述 Android 34 / WHPX / swangle 环境复验；本仓库 Issue #46 的 TCG `0xC0000005` 仍未复现，未宣称修复。

## ⚠️ 已知问题

- 已有 ext4 容量不足并带 qcow2 覆盖层的用户数据，本版只做保护性阻止，不会自动修复或重建覆盖层；需先备份再按提示处理。
- 本仓库 Issue #46（无硬件加速的 TCG 环境访问冲突）保持开放，等待现场日志与设备信息。

## 🙏 致谢

感谢上游 `RoutineMiku/apkstart` 社区报告者提供的 #217 / #219 线索。

---

**项目地址：** https://github.com/yuchen0x1/apkstart  
**问题反馈：** https://github.com/yuchen0x1/apkstart/issues  
**版本下载：** https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.5
