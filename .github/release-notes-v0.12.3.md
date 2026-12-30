## 📢 版本概述

本次修复本仓库 open issue #44「开机失败 · ADB 服务恢复失败」，并同步上游 0.6.7 已合入的安全与兼容修复：安装降级、JNI 误诊、窗口代理回环鉴权、开机隐藏窗状态与 ZIP 解压上限。同时修复 0.12.2 提交后主分支上 14 项单测夹具回归，建议所有用户升级。

## 🐛 问题修复

- **issue #44：ADB 服务恢复失败 / ECONNREFUSED 5044**
  - 私有 ADB 启动后就绪判定改为对 `127.0.0.1:<port>` 做真实 TCP 握手，不再只凭日志 `Event loop starting` 当就绪；握手被拒会终止并按 `tcp:<port>` 回退尝试，仍失败则报 `INSTANCE_ADB_NOT_LISTENING`。
  - 父进程 5044 被占用（`EADDRINUSE`）时先探测回环端口；没有可连接服务就按 80ms 递增退避重试抢占最多 6 次，仍不可用则如实报 `INSTANCE_ADB_PORT_BUSY`，不再把未知监听者当成可用 ADB 服务。
  - 客机注册连接失败统一归为 `INSTANCE_ADB_REGISTER_FAILED`（带地址端口）；`resetAdbServer` 会重启自有 ADB 服务并重试注册一次。
  - 开机早期 `device offline` / `device not found` / `no devices/emulators found` 不再累计错误并触发约 25 秒一次的 ADB 重置，避免打断 ARM 转译镜像首次开机；授权卡住（`unauthorized`）仍会检查并冷启动自愈。
- **安装降级（上游 #166）**：`install()` 与 `installMultiple()` 全部安装参数增加 `-d`，旧 AVD 残留更高 versionCode 时可直接降级覆盖，不再报 `INSTALL_FAILED_VERSION_DOWNGRADE`。
- **JNI 缺实现不再误诊（上游 #202）**：`No implementation found for` 不再被翻译成「缺少设备原生库 / 会自动切换兼容镜像」，明确指向应用自身原生方法、加固壳或 ABI 不兼容；也不再做无意义的清缓存重试。
- **窗口代理鉴权与超时清理（上游 #186）**：每次启动生成随机 16 字节 token；Node 侧每条请求、关闭钩子都携带，`agent.ps1` 逐条校验，缺失 / 空 / 不匹配回 `unauthorized`。调用超时或写入失败会从 `pending` 移除自身，避免旧请求吞掉后续响应。
- **开机隐藏窗（上游 5483bec）**：`park` / 关闭 `boothide` 后不再重新进入开机隐藏扫描；代理计时改用 `Stopwatch` 单调毫秒，避免 `Environment.TickCount` 32 位回绕。
- **ZIP 解压上限（上游 5dd063b）**：同步 inflate 与流式 `pipeTo` 都按中央目录声明大小 + 1MB 余量限制输出，并核对实际长度与声明一致；伪造小声明的大包会在写完前中止。
- **主分支测试夹具**：补齐 `preload` VM 的 `setTimeout` / `clearTimeout` 与 `quit-lifecycle` 的 `app.whenReady().catch` 桩，恢复 `npm test` 绿灯。

## 🔒 安全与兼容性

- 窗口代理回环端口新增每次会话随机 token 并强制校验，同用户会话的其他进程不能再随意操作窗口；空 token 也拒绝。
- ZIP 读取器新增解压炸弹保护与声明大小一致性校验，合法 ZIP/ZIP64 与现有拆分包解析不受影响。
- 安装命令新增 `-d` 属于放宽版本检查，不涉及权限提升或数据删除；`-r` 覆盖安装语义保持不变。
- 配置、已装应用与 AVD 无需迁移；版本号 `0.12.3` 与 `0.12.2` 行为兼容。

## 📦 下载与安装

| 文件名 | 平台 / 架构 | 说明 |
|---|---|---|
| `ApkStart-0.12.3-Setup.exe` | Windows x64 | 在线安装版，运行时按需下载或本地导入 |
| `ApkStart-v0.12.3-win64-portable.zip` | Windows x64 | 便携版，解压到可写目录运行 |
| `ApkStart-0.12.3-x86_64.AppImage` | Linux x86_64 | 便携版，首次启动按需下载运行时 |
| `ApkStart-0.12.3-amd64.deb` | Linux x86_64 | Debian / Ubuntu 安装包 |

- 已安装用户可通过「设置 → 软件更新」检查；同平台、同安装形态可直接覆盖升级。

## 🧪 验证结果

- 新增 `test/v0123-recovery-test.js` 8 项；`test/instance-adb-test.js` 增至 49 项；`test/apk-orientation-test.js` 增加 JNI 回归；`test/runtime-data-safety-test.js` 增加瞬时离线不重置 ADB 回归，并修复其 adb stub 缺省导出。
- `agent-compile.ps1`、`runtime-ownership-agent.ps1`、`pointer-hook-logic.ps1`、原生窗口 C# 行为测试（进程级执行策略绕过）全部通过。
- 本机 Node 22.23.4 完整 `npm test` 退出码 0：`test/apk-orientation-test.js` 48 项、`test/runtime-data-safety-test.js` 89 项、新增 `test/v0123-recovery-test.js` 8 项、`test/instance-adb-test.js` 49 项全部通过。因本机未安装 Electron 二进制，运行时以 `ELECTRON_OVERRIDE_DIST_PATH` 指向空目录避免测试夹具触发 Electron 下载；真实 Electron 打包与界面验证由发布流水线完成。
- `npm run readme:check`、`git diff --check` 通过。

## ⚠️ 已知问题

- issue #44 报告者的 Windows 10 机器与真实 ADB 端口竞争环境未在本机复验。
- 上游 0.6.7 的独立窗口 F11 隐藏窗修复（20b891b）未单独移植；本仓库 `appwin` 已有 `standaloneActive` 跳过 `fitNow` 的路径。
- 上游 0.6.7 内置手册 / 商店 MSIX 文档与构建来源证明（attestation）不适用于本仓库，未移植。
