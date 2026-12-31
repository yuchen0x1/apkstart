# 上游 Issue 审计（RoutineMiku/apkstart）

> 核对时间：2026-11-23。审计对象是上游公开的 92 条开放 Issue；结论只表示当前仓库有代码证据，不能替代报告者机器上的真实验收。
>
> **已修**：当前代码有明确修复和回归覆盖。**本轮新修**：在 0.10.4 中新增。**部分**：有诊断、降级或安全兜底，但仍需要对应 APK、硬件或系统复验。**平台/功能边界**：不是当前 Windows/Linux x86_64 内置后端能承诺的功能。

## 2026-12-31 本仓库 Issue #46 修复（v0.12.7）

- **#46（无硬件加速 TCG 崩溃）**：已定位并修复。本机复现确认 Android Emulator 37.x 官方移除 TCG（`emulator -help-accel` 标注 `off` 为 UNSUPPORTED），强制 `-accel off` + `ANDROID_I_WANT_MY_TCG=yes` 后 37.4.5 与 37.3.10 均在开机瞬间以 `0xC0000005` 崩溃（37.4.5 转储为 qemu 空指针解引用）；同时旧 `resolveEmulatorUrl()` 取索引首个包，默认装成 Canary 37.4.5（报告者运行时即 Canary 37.4.4）。修复：37.x 不再生成 `accel:'off'` 档（无加速时落到 `ACCEL` 诊断与一键开启硬件加速），`pickStableEmulator()` 只选 `channel-0` 官方稳定版，修复方案新增「重装为稳定版运行时」。
- 回归：`test/auto-test.js`、`test/engine-test.js`、`test/repair-test.js`、`test/gpu-info-test.js`、`test/snapshot-partition-safety-test.js`；本地完整 `npm test` 退出码 0。未在报告者 Windows 10 / i5-6500 环境复验，不宣称纯软件模拟可用。

## 2026-12-30 上游全量开放 Issue 复核（v0.12.6）

本次通过 GitHub API 拉取上游 `RoutineMiku/apkstart` 全部 **142 条开放 Issue**（不含 PR）。上游 `main` 仍为 0.6.7 的 `4d3dba4`，本次没有新的上游提交可移植。下表按编号覆盖全部 142 条；分类只表示本仓库的代码与测试证据，不代替报告者机器复验，也不能替上游关闭 Issue。

### 本轮新增代码改进

- **#175（0xC0000409 fast-fail）**：新增 `EMULATOR_FASTFAIL` 诊断。`0xC0000409` / 3221226505 / `STATUS_STACK_BUFFER_OVERRUN` 不再落入 `UNKNOWN`；提示更新运行时并导出报告，不建议在多种组合均失败时反复重试。没有把该退出码直接归因显卡。
- **#196（dm-verity 数据损坏）**：新增 `DATA_CORRUPT` 诊断，匹配内核 `dm-verity ... corrupted` / `device-mapper: verity ... corrupted`，提示先备份、再在「运行时」页重置安卓数据；正常 `androidboot.veritymode=enforcing` 不误报。商店版只读运行时复制已有实现；F11 窗口隐藏与横屏面板问题未在本轮复验。
- **#212（ADB 离线）**：新增 `ADB_OFFLINE` 诊断（`device offline`、adbd 拒绝连接、`adb 连接异常`），给出退出其他模拟器、备份后重置安卓数据与导出报告的处理顺序；未修改 ADB 恢复状态机，未宣称根治。
- **#213（snapshot operation pending）**：新增 `SNAPSHOT_PENDING` 诊断；`layers.js` 清理清单与启动前 `clearLocks` 覆盖模拟器实际使用的 `snapshot.lock.lock`（含目录型锁），并增加“不删快照数据”回归。若报告者目录在 exFAT/网络盘/同步盘或仍有其他模拟器占用同一 AVD，锁清理本身不能解决，因此未宣称根治。
- **#216（深色主题）**：本仓库已有 `system / light / dark` 主题设置与持久化、主题事件回归，无需改动。
- **#217 / #219 / #218**：沿用 0.12.5 结论；#217 部分覆盖、#219 既有退出清理但未现场复验、#218 仅截图信息不足。
- **#209（上游 NSIS 自更新）**：本仓库更新器采用 `shell.openPath → explorer.exe apply.cmd → spawn` 三级脱离与 `pendingApply` 诊断，不是上游的 `spawn(powershell)` 路径，未在真实升级环境复验。

### 全部 142 条开放 Issue 分类

| 分类 | 数量 | 编号与结论 |
|---|---:|---|
| 已有代码/测试覆盖 | 60 | #2、#3、#5、#8、#10、#11、#14、#19、#21、#23、#26、#27、#30、#32、#33、#34、#35、#36、#37、#40、#41、#42、#45、#48、#49、#52、#53、#58、#59、#61、#67、#82、#85、#89、#91、#98、#100、#102、#104、#105、#106、#110、#111、#114、#116、#124、#125、#131、#140、#143、#144、#145、#147、#151、#166、#185、#186、#202、#207、#216。历史修复/覆盖包括安全与 ZIP、下载校验、镜像/数据目录、窗口嵌入/DPI、多开/脚本、i18n、语言与更新器、ADB 恢复、安装降级、APKS、WinAgent 鉴权等；旧现场仍需对应设备复验的条目不应理解为全部硬件环境已根治。 |
| 部分覆盖或待环境复验 | 37 | #6、#7、#15、#16、#20、#25、#29、#31、#46、#54、#55、#60、#66、#69、#73、#80、#81、#122、#127、#133、#135、#136、#146、#148、#152、#159、#162、#169、#173、#175、#181、#196、#209、#212、#213、#217、#219。包括诊断/降级已具备但缺报告者日志或硬件的条目、语言切换与性能/显卡/蓝屏问题、上游更新器差异、旧 userdata 自造镜像问题与新诊断。 |
| 平台/功能边界 | 35 | #24、#47、#57、#62、#64、#65、#74、#77、#79、#86、#87、#88、#97、#99、#112、#126、#128、#129、#155、#160、#164、#165、#167、#168、#170、#172、#174、#176、#183、#195、#197、#200、#204、#205、#208。包括 Linux GNOME 原生嵌入、macOS、Windows ARM64、Magisk/root、蓝牙、纯净发行/商店文档、网络桥接、系统级剪贴板粘贴、GPS 定位、翻译协作与第三方分发/修复工具等，不属于本版可验证的代码修复。 |
| 信息不足或应用/硬件特异 | 10 | #70、#83、#90、#107、#149、#182、#199、#210、#211、#218。缺少完整日志/截图文字/版本信息，或属于特定 APK、安装器截图与磁盘占用截图，无法据现有证据定位到本仓库代码。 |

### 验证边界

- 本地定向：`node test/auto-test.js` 118 通过、0 失败；`node --test test/runtime-data-safety-test.js` 89 通过、0 失败。完整 `npm test` 以本次发布前执行结果为准。
- 不把自动测试夹具当作真实 Android 34 / WHPX / GPU 环境验收；不因分类覆盖而关闭任何上游 Issue（本仓库对上游无写权限）。本仓库 #46 已在 v0.12.7 定位根因、修复并关闭。

## 2026-12-30 上游同步（v0.12.5）

本次复核上游 `main` 仍为 [`4d3dba4`](https://github.com/RoutineMiku/apkstart/commit/4d3dba4daeaa829159ce68f013f2791d4d6a89e3)（0.6.7），自 2026-12-19 审计后没有新的主线提交。新增开放报告集中在 12 月 24–25 日：#217、#218、#219。

### 上游开放 Issue 核对（截至 2026-12-30）

| 上游问题 | 当前核对结果 | 证据与验收边界 |
|---|---|---|
| [#217 v0.6.7 安卓无法开机（`init_user0_failed`、ext4 仅 64MB）](https://github.com/RoutineMiku/apkstart/issues/217) | **部分覆盖，未在报告者设备复验** | 本仓库 `ensureDataPartition()` 现在对已有 userdata 与新建 seed 均在 `resize2fs` 前执行 `e2fsck -fy`，接受 0/1/2；已有 userdata 的加密位清除与恢复放在 `try/finally`，e2fsck 失败也恢复 ENCRYPT 位并阻止启动；ext4 容量不足且存在 `.qcow2` 时停止修改基础镜像和 overlay，提示备份后走修复流程；诊断新增 `DATA_PARTITION_FULL`（`init_user0_failed` + ENOSPC 同时出现），并收紧 `SNAPSHOT` 只匹配明确的加载失败/损坏文本。注：上游称新建 seed 不是 clean 状态，本仓库 `buildEmptyExt4` 自建 seed 会将 `s_state` 写为 clean，但本版仍统一先检查。 |
| [#219 退出后 qemu-system-x86_64 残留](https://github.com/RoutineMiku/apkstart/issues/219) | **既有保护，未新增修改** | 报告未填写 ApkStart 版本、Windows 版本与虚拟化环境。本仓库已有 `before-quit` 退出清理、runtime 进程所有权校验，以及 `test/quit-lifecycle-test.js`、`test/runtime-ownership-test.js` 覆盖；未取得报告者环境日志，不能宣称该现场已修复。 |
| [#218 占用空间大](https://github.com/RoutineMiku/apkstart/issues/218) | **信息不足** | 正文仅有磁盘占用截图，无版本、目录大小明细或可操作诉求；运行时、系统镜像、AVD 与应用的占用说明已在 README 中提供，本轮未改动。 |
| [#46 TCG 访问冲突](https://github.com/yuchen0x1/apkstart/issues/46)（本仓库） | **v0.12.7 已修复并关闭** | 根因：37.x 官方移除 TCG，强制 TCG 必崩；且默认运行时误选 Canary。修复：37.x 不再安排 `accel:'off'` 档、默认只装官方稳定版、修复方案提供重装稳定版运行时。未在报告者设备复验。 |

### 本轮实现与验证边界

- 修改 `src/core/emulator.js`、`src/core/doctor.js`，回归见 `test/snapshot-partition-safety-test.js`、`test/auto-test.js`。
- 本地完整 `npm test` 退出码 0；专项 `node --test test/snapshot-partition-safety-test.js` 83 项通过，`node test/auto-test.js` 117 项通过。PowerShell 原生/受策略限制的脚本用例按本机环境跳过，不计为通过。
- 未在报告者的 Android 34 / WHPX / swangle 环境复验，未自动删除或重建任何用户 `.qcow2` 或 unknown userdata；不替上游关闭 Issue。

## 2026-12-19 上游同步（v0.12.3）

本次复核上游 `main` 为 [`4d3dba4`](https://github.com/RoutineMiku/apkstart/commit/4d3dba4daeaa829159ce68f013f2791d4d6a89e3)（2026-12-15 21:58 +0800，`release: 0.6.7`）。自上次基线 `16790dd`（0.6.6）起上游新增 6 个提交：`59ba430`（shell:open scheme 校验）、`5dd063b`（ZIP 解压输出上限与声明大小校验）、`5483bec`（开机隐藏窗状态与计时）、`20b891b`（embed/park 查找已嵌入画面窗口）、`6f093fb`（发布资产构建来源证明）、`4d3dba4`（0.6.7：安装 `-d`、独立窗口 `_detachedMode`、虚拟化检测、WinAgent token、手册与商店文档）。

### 上游提交适配结论

- **`59ba430` shell:open**：已核对本仓库 `src/main.js` 的 `shell:open` 已有 http/https 协议校验，无需改动。
- **`5dd063b` ZIP 上限**：已移植。`decodeEntry` 用 `min(调用方上限, 声明大小+1MB)` 限制 `inflateRawSync` 并校验解出长度与声明一致；`pipeEntry` 同步按声明 + 余量限制流式输出。新增回归覆盖声明不符、同步/流式解压炸弹与合法 deflate。
- **`5483bec` 开机隐藏窗**：已移植核心。`_bootHideStart` 改为 0 哨兵，`boothide` 开启才进入快扫，`boothide off`/`park` 清零；计时改为 `Stopwatch` 单调毫秒 `TickMs()`，替换 `Environment.TickCount` 并补齐零点/回绕守卫。
- **`20b891b` / `4d3dba4` 独立窗口与 embed 查找**：未移植 `_detachedMode` 与 `FindEmulatorAnywhere()`；本仓库 `appwin` 已有 `standaloneActive` 跳过 `fitNow()` 的路径，未在本轮改变独立窗口模式语义。
- **`4d3dba4` 安装降级（#166）**：已移植。`install()` 与 `installMultiple()` 的全部替代参数加 `-d`。
- **`4d3dba4` WinAgent 加固（#186）**：已移植并加强。Node 侧每次启动生成 16 字节随机 token，请求/关闭钩子/`dispose` 携带；`agent.ps1` 逐条校验，缺失、空 token 或不匹配统一回 `unauthorized`；`call()` 超时或写入失败从 `pending` 移除自身。
- **`4d3dba4` 虚拟化检测（#181/#173）**：本仓库 `preflight`/`doctor` 的硬件加速判定已有独立实现与用例，未改动。
- **`6f093fb` attestation、手册与商店 MSIX 文档**：不适用于本仓库发布链（无内置手册、不发 MSIX、无 attestation 资产），未移植。
- **本仓库 issue #44（ADB 服务恢复失败）**：同步修复 `instance-adb` 就绪回环握手、5044 `EADDRINUSE` 退避重试与 `INSTANCE_ADB_PORT_BUSY`、`registerEmulator` 错误分类、`resetAdbServer` 重启重试，以及 `engine` 对开机早期 `device offline` 不再累计触发 ADB 重置。

### 上游开放 Issue 核对（截至 2026-12-19）

- **#202 网易易盾 `MyJni.load No implementation found` 被误报「缺少设备原生库」**：已修。`friendlyLaunchError` 与 `installer` 增加 JNI 缺实现分类，不再声称缺少原生库或自动切镜像，也不清缓存重试。
- **#196 商店版只读运行时 / F11 隐藏窗口 / 横屏**：只读运行时本仓库已有复制/隔离逻辑；F11 独立窗口未移植（见上）；横屏已有既有旋转支持。
- **#209 NSIS 自更新 0.6.6→0.6.7 未安装**：本仓库更新器不是上游的 PowerShell `spawn` 方式，已有 `shell.openPath` → `explorer.exe apply.cmd` → `spawn` 三级脱离与 `pendingApply` 日志诊断，不直接适用；未在真实升级环境复验。
- **#207 请求支持 `.apks`**：本仓库已有 `apk-bundle.js` / `parseBundle` 与 `install-multiple` 流程，无需改动。
- **#185 下载缺哈希校验**：本仓库组件下载已带 `expectSha1`/`expectSha256` 与 `verifyComponent`，不适用。
- **#210 / #205 / #204 / #200 / #199 / #197 / #195 / #186 / #183 / #182 / #181 / #177 / #176 / #175 / #174 / #173 / #172 / #170 / #169**：说明文档/环境问题、功能请求或需要报告者日志与设备复验的项目；除 #186 已在 0.12.3 修复外，本轮未宣称解决。上游最新开放 issue 的关闭权限不在本仓库。

## 2026-12-05 上游同步（v0.12.1）

本次复核上游 `main` 为 [`16790dd`](https://github.com/RoutineMiku/apkstart/commit/16790ddc426b9f94111a2a8f84f24671bdc70481)（2026-12-01 20:34 +0800，`release: 0.6.6`）。自上次基线 `a694e53` 起上游新增 5 个提交（0.6.5 → #162 → 换机兼容 → UNC → 0.6.6）。上游开放 Issue 由 105 条降到 **70** 条（不含 PR），其中 11-26 之后新建 14 条：**#155**、**#159**、**#160**、**#162**、**#164**、**#165**、**#166**、**#167**、**#168**、**#169**、**#170**、**#172**、**#173**、**#174**。本仓库对上游没有写权限，以下修复只落在本仓库。

### 上游提交适配结论

- **0.6.5 新功能**（`106af17`）：八语种界面与英文手册（PR #43）、Magisk root（`src/core/magisk.js`）、应用数据总目录一键迁移（`data-dir.txt` 指针）、数据分区上限 128GB→1TB、低内存机默认关闭预热。**均未移植**：本仓库界面为 5 语种且无内置手册，数据目录由 `instanceContext.dataDir` 按实例推导（不存在 `data-dir.txt` 指针体系），数据分区仍钳在 64GB，Magisk 与 root 不在承诺范围（#128 / #155 保持边界）。预热相关的内存自适应本仓库已有自己的低配降级策略。
- **#162 系统语言误判**（`6273a34`）：上游的判据改为 `persist.sys.locale` + ActivityManager configuration，并新增「重试 3 次 / 冷却 24 小时」与手动切换指引。本仓库已有 `core/guest.js` 的 `applyLocale` / `probeLocale`（以 `am get-config` 为唯一判据）并在一键汉化后读回真实语言，判据本身没有问题；**未移植**重试与冷却机制，首次写入失败后仍需用户手动重试。
- **换机兼容**（`6d05da2`）：窗口按 `workArea` 收敛并在显示器变化后拉回、`pathToFileURL`/`shell.openPath` 支持 `#` `%` 中文路径、系统探针强制 UTF-8、`gpuVendorOf` 认中/日/韩显卡名、体检新增 ARM64 / HVCI / 非 NTFS 网络盘 / 8.3 短名关闭项。**未移植**；本仓库已在启动时读 `workArea` 并转换 8.3 短名，但不监听显示器变化，图标 URL 仍是手拼 `file:///`。
- **UNC 数据目录**（`fce34b3`）：随数据目录指针体系一起，不适用本仓库。
- **0.6.6 六项修复**（`16790dd`）：本轮落地五条，见下；数据目录指针告警因本仓库无该体系而不适用。

### 本轮移植与新增修复

- **版本比较按语义化版本**：`0.12.1-beta < 0.12.1`、`1.2 == 1.2.0`、`+build` 不参与。本仓库旧实现比上游报告的更糟：`cmpVer('1.2','1.2.0')` 返回 -1、`cmpVer('1.0.0+build7','1.0.0')` 返回 1，除了收不到正式版外还可能让同一版本反复提示更新。
- **主界面初始化逐步兜底**：设置读取三次退避重试，其余步骤逐个 `catch`，`startPolling()` 必定启动。这是本仓库 open issue **#38「第二次打开一直卡死」** 最可疑的成因：旧 `init()` 任一 `await` 抛错都会跳过轮询，界面永久停摆。已修代码路径，**未在报告者机器复验**。
- **设置写入重试**：保留 `EPERM`/`EBUSY` 退避重试与 `.bak`，但**与上游不同**：本仓库仍坚持「改名失败就如实抛错、不改写原文件」——`test/store-integrity-test.js` 有明确用例要求失败时不破坏现有配置（上游选择直接覆盖写）。这里优先保证「不留下半截配置」，代价是极端占用下本次保存会失败并提示。
- **接管实例 `isAlive()`**：快照保存与空闲回收不再以 `running()` 为唯一闸门。本仓库的接管路径本来就是「关掉软件再打开秒进」，因此这条对第二次启动后的快照更新影响直接。
- **`resize2fs` 动态超时**：约 1 秒 / 60MB，下限 3 分钟、上限 30 分钟，超时报可读原因。本仓库分区上限 64GB，但机械盘上仍可能超过旧的 180 秒。
- **快照保存校验**：对比 `snapshot.pb` 的 mtime / 大小并识别 `save request is ignored`。本仓库 `_saveViaAdb` 原先只在回调里返回 `!err`，emulator 拒绝保存时退出码仍为 0，旧快照会被当成本次存好。

### 新增 Issue 逐条核对

- **#162 引擎语言不生效**：本仓库判据正确（`am get-config`），缺自动重试；设为待补。
- **#166 卸载后重装报 `INSTALL_FAILED_VERSION_DOWNGRADE` 却没有已装 APK**：本仓库有中文提示「已装版本更高，先卸载再装」，但此时用户没有可卸载条目，提示会误导；安装命令也没有 `-d` 兜底。**未修**。
- **#165 访问不到局域网 / 无桥接**：QEMU user-mode NAT 的结构性限制，本仓库同样只有 DNS 加速与代理，**不承诺**。
- **#159 一直 booting**、**#173 Surface 无硬件加速**：需要报告者的日志与设备信息，本仓库有诊断与降级，不宣称根治。
- **#155 / #170 / #128 调试模式与 Magisk**：上游 0.6.5 提供了实验性 Magisk（`-ramdisk` + 用户自备修补镜像），#170 又指出该指引本身不成立（`ramdisk.img` 是裸 cpio，Magisk App 无法解包）。本仓库不移植。
- **#167 安装包切换「个人 / 全部」重复语言选择**：上游 NSIS 安装器脚本问题，本仓库安装器不同，不适用。
- **#168 隐藏通知栏**、**#172 自定义全局快捷键**：功能请求，未实现。
- **#169 Win10 独立窗口不显示**：本仓库 0.11.6 的「嵌入失败回退后显式显示模拟器窗口」已覆盖同类路径，待报告者复验。
- **#174 微信 arm64 闪退**、**#164 PS App 429**、**#160 PUBG 性能**：应用侧 / 翻译层 / 网络侧问题，非本层可修。

### 验证边界

本轮完整 `npm test` 在 Windows 本机通过（含新增 17 项回归；PowerShell 原生窗口用例按本机执行策略跳过）。未复验：#38 报告者机器、真实 OneDrive/移动云盘占用下的写入、真实模拟器上的快照恢复、Cloudflare/Google DNS 解析效果，以及 #149 / #152 / #162 报告者环境。不据此替上游关闭任何 Issue。

## 2026-11-26 上游同步（v0.11.10）

本次复核上游 `main` 为 [`a694e53`](https://github.com/RoutineMiku/apkstart/commit/a694e53834cfb617f8591ecf3f94e824e600b5d8)（2026-11-26 18:17 +0800，`feat: 多语言界面、自定义系统镜像与内存优化`）。上游开放 Issue 共 **105** 条（不含 PR）；相较上次审计新增 #148、#149、#150、#151、#152。本仓库对上游没有写权限，以下修复只落在本仓库，不代替上游关闭 Issue。

### 上游提交适配结论

- **8 语种界面**：上游新增英/俄/越/西/葡/日/韩词典。本仓库已有中/英/西/越/俄五语界面与更严格的词典回归，因此不直接合并上游词典文件；本轮把上游俄语、越南语中能对应本仓库源文案的缺失条目补入，俄语覆盖从 344 条增至 680 条（57.0%），越南语从 344 条增至 654 条（54.9%），其余未翻译条目继续回落英文。日语/韩语/葡语未加入界面：上游词典只能覆盖本仓库 1192 条源文案中的 325 / 413 / 110 条，且不含自动化面板的完整词条，加入后会出现大面积英文夹排，未达到本仓库对受支持语言的覆盖门槛。
- **自定义系统镜像**：本仓库已有 `src/core/images.js` 镜像适配层（导入、体检、启用、恢复默认、独立 AVD），不采用上游直接填写目录的实现；用户数据隔离和失败回退更完整。
- **后台内存优化**：已移植「主窗口隐藏时暂停状态轮询、回到前台立即补刷」和「托盘按状态指纹更新、重建时清理旧图标与定时器」，并覆盖系统面板轮询。
- **构建与 CI 部分**：上游 MSIX 语言资源、Gitee 发行说明回填不属于本仓库构建链（本仓库不发 MSIX、不使用 Gitee 发布），未移植。

### 新增 Issue 逐条核对

- **#150 DNS 服务器可选**：本轮实现。设置 → 网络、声音与后台新增「DNS 服务器」，可选国内（阿里 / 腾讯，默认）、Cloudflare、Google；仅在开启网络加速时传给模拟器，未知值回落国内，关闭加速时不传 `-dns-server`。`test/auto-test.js` 增加参数层回归。
- **#151 俄语/英语补丁**：本仓库已有英语与俄语界面；本轮并入上游俄语缺失条目，不引入第三方补丁包。英语覆盖保持既有 1192 条。
- **#152 安装应用失败**：上游日志只显示 `install-failed`，没有安装包、ADB 原始错误或设备状态，无法复现根因。本仓库安装链在失败前检查 ABI、`/data` 剩余空间和运行时可用性，失败时返回具体错误而不谎称重试；本轮未修改安装逻辑，也不宣称已修复该报告。
- **#149 ADB 启动崩溃**：报告没有版本、日志或复现步骤。本仓库使用每实例独立 ADB 路由，并在终止/接管前校验进程身份；本轮没有新增改动，保留为需要原始日志的待复验项。
- **#148 真正的便携版**：本仓库便携包可把运行时放在 exe 旁边的 `runtime/`，但配置、APK 缓存、AVD 与图标仍在用户数据目录（Windows 为 `%APPDATA%\apkstart`）。把全部用户数据随包移动属于数据目录迁移/多实例边界，本轮未实现，不把「运行时便携」写成「整包便携」。

### 验证边界

完整 `npm test`、隔离 Electron 界面审计、`test/auto-test.js` 的 DNS 参数回归和 `test/i18n-test.js` / `test/i18n-language-test.js` 均需在发布前重新执行；上游报告者的显卡、系统版本、APK 与网络环境未在本机复验，不能据此关闭 #149 / #152 或宣称安装兼容性已根治。

## 2026-11-25 自动 GPU 恢复复核（v0.11.7）

本次通过 GitHub API 复核的上游 `main` 仍为 [`7e2c5503`](https://github.com/RoutineMiku/apkstart/commit/7e2c5503b908c0a4d55283c85244a8e09b2725c7)。自动 GPU 选择的相关实现来自两个既有提交：

- [`f172f906`](https://github.com/RoutineMiku/apkstart/commit/f172f9060a37bc736e3742f4c535ae35b927805e)：Windows AMD 的 `host` 启动禁用 Vulkan，并通过 `badGpuVulkanTried` 为同一 emulator 版本提供一次恢复尝试，避免历史 `badGpu=host` 记录长期迫使软件渲染。
- [`df7ef86d`](https://github.com/RoutineMiku/apkstart/commit/df7ef86dab6bad5ef50eabfe834fe9924de55cb5)：删除按 AMD 厂商无条件优先 `swangle` 的逻辑，默认 `host` 优先并保留软件渲染候选。`host` 后端选择不等于指定物理独显或证明客机已经采用硬件渲染。

本仓库此前已有 Windows AMD `-feature -Vulkan`、自动窗口的 `host` 优先和逐级回退，但仍沿用缺少原因、时间与环境证据的长期失败记录。本轮改为只接受明确 `GPU_INIT` / `GPU_MODE` 证据，对同一运行时、驱动与显示环境最多退避 24 小时；旧记录、过期或环境变化恢复正常候选顺序，原失败后端启动成功后清除记录。手动后端继续固定，低配、远程显示与明确嵌入模式保留各自的兼容策略。

本轮真实启动还发现 Qt `UpdateLayeredWindowIndirect failed` 单条宿主窗口合成警告被归为 `GPU_INIT`，会把仍在开机的客机提前中止并记入 GPU 失败记录。现仅保留诊断说明，不再以该警告单独证明安卓显卡初始化失败；行为回归覆盖警告跨过早期检查时间后仍继续开机且不写失败记录。

性能设置页同时区分当前实际运行参数和下次启动计划，另行标明下次选档依据；两组参数不同不必是用户刚保存过设置，也不能把下一次的策略解释为当前故障原因。最终完整 `npm test` 与隔离 Electron 界面审计已通过；PowerShell 原生窗口行为等用例按本机环境条件跳过，未改变系统策略。

本机使用生产 `EmulatorEngine`、隔离配置和全新 AVD，以自动模式及旧 `37.4.2.0|host` 记录启动，实际选择 `host` 并完成冷启动；日志确认 WHPX，客机 SurfaceFlinger 报告 NVIDIA RTX 5060 / OpenGL ES 3.1。本次运行时约 48 秒就绪（含前置检查总约 69 秒），仅为一次启动观察，不是性能提升基准。哔哩哔哩安装和 `MainActivityV2` 启动成功，Android 客机截图显示首次隐私确认页；未代用户同意或登录，未验收到应用主页面。视频性能、帧率、长时间稳定性和其他显卡环境未验收，少量首帧统计不能作为流畅度证据；不能据此关闭上游 #133 / #146 或宣称显卡兼容性已根治。Windows 物理显卡偏好 `UserGpuPreferences` 仍未移植。

## 2026-11-25 修复复核（v0.11.5）

上游 `main` 仍为 11 月 22 日的 `7e2c550`。本次又发现 [#147 请求 Linux 版](https://github.com/RoutineMiku/apkstart/issues/147)（11 月 25 日 14:06 创建）；本仓库已有 Linux x86_64 AppImage / deb，但这不包含 GNOME / Wayland 原生嵌入能力。自有仓库本轮检查无开放 Issue，也无开放 CodeQL、Dependabot 或 Secret Scanning 告警。

针对 #133 / #146 暴露的日志与恢复链，本次在本仓库重现并修复：

- ADB 在线判断错误匹配序列号前缀或 offline 文本，主实例显式恢复未重启自有 daemon。
- 设备状态枚举期间客机身份替换后仍执行恢复操作，以及 ADB 重启失败被吞掉后反复等待。
- Vulkan 属性行和真实初始化日志共存时整组日志被误删，普通退出码被误报为访问冲突。
- 手动固定 GPU 在后续重试被替换，以及非 Windows 未探测显卡被强制归为软件渲染。
- 修正访问冲突的过度归因，并对 APK 必需 Vulkan 特性明确给出“尚未验证”的兼容性提示。

以上结论来自可重复夹具和回归测试，不能证明报告者的硬件兼容问题已根治；不替上游关闭 #133、#135 或 #146。`UserGpuPreferences` 尚未移植，实际 Vulkan 应用支持仍需客机能力与对应 APK 验收。

## 2026-11-25 早前复核（v0.11.4）

本次通过 GitHub API 重新核对上游提交、发行、开放 Issue 与近期评论。上游共有 **100 条开放 Issue**（排除 PR）；相较 11 月 23 日最初审计的 92 条，新增 #133、#135、#136、#140、#143、#144、#145、#146，其中 #140 已在 11 月 24 日复核。以下时间均为北京时间。

- 上游 `main` 最新仍为 [`7e2c550`](https://github.com/RoutineMiku/apkstart/commit/7e2c5503b908c0a4d55283c85244a8e09b2725c7)，提交时间为 **2026-11-22 20:15**，内容为 Gitee 发行说明回填诊断。本次没有发现 11 月 24 日以后新增的主线提交。
- 最高功能版本仍为 [v0.6.4](https://github.com/RoutineMiku/apkstart/releases/tag/v0.6.4)。上游 `/releases/latest` 返回后补发的 v0.6.3，不能将其发布日期当作更高版本号。
- [PR #142 英文](https://github.com/RoutineMiku/apkstart/pull/142)、[PR #141 西语](https://github.com/RoutineMiku/apkstart/pull/141)、[PR #139 拆分包](https://github.com/RoutineMiku/apkstart/pull/139) 和 [PR #137 keymapEngine 作用域](https://github.com/RoutineMiku/apkstart/pull/137) 均尚未合并。本仓库已有语言入口和拆分包安装，但没有引入上游 `keymapEngine` 模块，因此不能把“不存在该引用链”表述为已移植其按键映射功能。

| 上游问题 | 当前核对结果 | 证据与验收边界 |
|---|---|---|
| [#146 APK 启动失败 / 0xC0000005](https://github.com/RoutineMiku/apkstart/issues/146) | **部分覆盖，未证明根治** | 11 月 24 日 22:11 创建，11 月 25 日 12:55 有 ADB `device offline` 新评论。`emulator.js` 有访问冲突熔断、Vulkan 崩溃降级；`engine.js` 有 ADB 启动自愈；`adb.js` 有安装传输重试。帖子缺少 APK、硬件资料和完整日志，不能承诺对应机器已修复。 |
| [#145 没有英文](https://github.com/RoutineMiku/apkstart/issues/145)、[#144 No English](https://github.com/RoutineMiku/apkstart/issues/144) | **入口与主要界面已覆盖** | `src/i18n/index.js`、设置语言下拉框和语言往返回归已存在；不代表所有核心诊断、手册和非英文词条都已完整翻译。 |
| [#143 无 Windows 安装包](https://github.com/RoutineMiku/apkstart/issues/143) | **上游分发问题，本仓库未复现** | 本次核对的正式 v0.11.3 Release 已包含 `ApkStart-0.11.3-Setup.exe` 与便携 ZIP。后续版本继续由 Release 工作流构建 Windows / Linux 资产。 |
| [#135 Vulkan 兼容](https://github.com/RoutineMiku/apkstart/issues/135) | **仍有能力差距** | host / lavapipe 选项及禁用 Vulkan 的崩溃回退不等于 Android 应用可用 Vulkan；尚无对应应用侧能力检测与真实 APK 验收。 |
| [#136 Gitee 无制品 / GitHub 下载慢](https://github.com/RoutineMiku/apkstart/issues/136) | **本仓库已有下载回退，实测速率未知** | 维护者说明 Gitee 制品受大小限制。本仓库 v0.11.3 已发布官方优先、失败或持续低速后切换 GH-Proxy 的机制；没有中国大陆真实吞吐测量。 |
| [#133 AMD 780M + Emulator 37.4.1 访问冲突](https://github.com/RoutineMiku/apkstart/issues/133) | **部分覆盖，待对应设备验证** | 已有同类诊断、降级和熔断，但未取得报告者环境的可复现日志，不能把止损当成驱动兼容性修复。 |

另外确认一个**旧功能差距**：上游 v0.6.4 的 Windows `UserGpuPreferences` 系统默认 / 核显 / 独显偏好尚未移植。当前 `host`、`swangle`、`software` 是渲染后端选择，不等于指定物理显卡。中 / 英 / 西 / 越 / 俄语言入口存在，缺失词条会回退英文，也不等于所有语言都已全量翻译。

本次定向回归覆盖自动启动逻辑、i18n 语言切换与词条往返；没有在 #133 / #146 报告者的设备、对应 APK 或 Vulkan 应用中完成端到端复验。没有替上游关闭这些未验收的问题。

## 2026-11-24 复核（v0.10.9）

| 上游问题 | 影响范围 | 本仓库是否存在 | 结论 |
|---|---|---|---|
| [#140 退出时自动关闭 Windows Terminal](https://github.com/RoutineMiku/apkstart/issues/140) | 进程 / 窗口生命周期 | 曾存在同源风险，已修 | 主进程没有 `taskkill` 或按名字 kill；本轮把更新脚本里「按 PID 强杀」改成启动时记录本程序的进程出生凭据、结束后只按该凭据终止，无法验证就跳过；`windowctl.ps1` 删除按 `emulator\|qemu` 进程名扫描窗口的兜底；`priority.ps1` 改为只作用于本实例进程树中通过归属验证的 PID。仍需在多用户会话、Windows Terminal / PowerShell / 其他 QEMU 并存的实机上复验。 |
| [#139 拆分包备份后自动重装](https://github.com/RoutineMiku/pull/139) | Split APK / APKS / XAPK | 已覆盖 | `installer.finishInstall()` 对 bundle 走 `installMultiple(bundle.files)`；启动时缓存缺失的自动补装同样按 `parseBundle` + `installMultiple`；备份侧按分片打包，恢复时以 `kind: apks` 交回安装器。 |
| [#94 音量设置改用 `cmd media_session volume`](https://github.com/RoutineMiku/pull/94) | Android 音量 | 已覆盖 | `android.js` 已改用 `cmd media_session volume`，带 `--get` 档位换算和音量键兜底。 |
| [#22 `qemu-img` 参数顺序](https://github.com/RoutineMiku/pull/22) | 运行时磁盘 | 已覆盖 | `emulator.js` 的 `_qemuImg` 使用 `qemu-img <op> -f raw …` 的正确顺序。 |
| [#91 并行下载未校验 Content-Range](https://github.com/RoutineMiku/issues/91) | 更新 / 镜像下载 | 已修 | `download.js` 校验 `Content-Range` 起点、终点、总长、`Content-Length`、strong ETag 与最终 URL 身份绑定；下载身份回归 29 项通过。 |
| [#98 便携版更新死循环](https://github.com/RoutineMiku/issues/98) | 在线更新 | 已修并加固 | 载荷与 Setup 校验、装前备份、装后核验、失败回滚与失败凭条已具备；本轮 `pending.json` 凭条改为**通过载荷前置校验之后**才写，校验失败不再留下「更新卡住」的假状态。 |
| 上游 `feat/pluggable-backend` 分支 | 架构 | 未移植 | 上游新分支与本仓库已有的引擎 / 运行时 / 分身适配层重叠，直接合并会覆盖独立实现；需要单独做接口对齐与迁移评估，不并入本轮补丁。 |

## 结论摘要

- 本轮完成四个仍能在本仓库落地的缺陷：Store 版只读运行时（#116）、跨进程嵌入被 `SetParent` 拒绝时的独立窗口兜底（#5）、嵌入窗口的 Android Home/Overview/Back 快捷键（#11）、启动窗口按主窗口显示器定位并提前隐藏主界面（#111）。
- 历史安全、路径、下载、DPI、窗口生命周期、方向和自动更新问题已有代码与测试覆盖，见下表；其中 #122、#127 这类宿主系统崩溃不能仅凭 ApkStart 日志归因。
- Linux GNOME 原生嵌入、macOS、Windows ARM64、Magisk、蓝牙等仍不属于本版本承诺范围；真实 Android 应用、混合 DPI、多显示器和商店沙箱仍需实际环境验收。

## 当前代码已修

| Issue | 当前结论与代码证据 |
|---|---|
| #2、#91 | APK 包名/路径净化、下载失败清理、`Content-Range`/摘要校验、ZIP-slip 防护和安全回归测试。|
| #3 | 启动闸门、兼容镜像和 `ensureAvd()` 使用同一套系统镜像口径。|
| #8、#46 | 数据分区按磁盘空间推导并就地核验；BOM/损坏配置保留恢复副本；userdata 与 ext4 初始化失败会中止启动。|
| #10、#14、#23、#35、#48 | 运行时目录、安卓数据目录可分别迁移；便携包会重新定位，不把只读包路径当作可写 AVD。|
| #19、#27、#28 | 原生代理按可执行文件、运行时目录和 AVD 身份限定作用域，不隐藏微信、UU 等无关 Qt 窗口。|
| #21、#70 | APK/分包安装采用流式读取与落盘，不把大包整体读入内存。|
| #26、#66、#67、#80 | 运行时下载支持分块、断点、测速换源、进度日志和失败后原子落盘。|
| #30、#77 | README、设置和诊断报告说明 CPU、内存、磁盘、加速和运行时占用。|
| #32、#33、#34 | 鼠标映射、Win32 Z 序、右键返回和平滑滚轮链路已修；仍需真实设备验证具体应用输入。|
| #36、#37 | ARM 兼容镜像、ABI 检查和缺少原生库的安装前提示已接入。|
| #40、#49、#99 | 窗口代理声明 PerMonitorV2，矩形使用物理像素并持续贴合；非 100% 缩放的完整鼠标验收仍需真人操作。|
| #41、#81 | 按 APK 方向选择 LCD 冷启动；方向不符时询问是否重启，不静默清除应用数据。视频流畅度仍取决于 GPU/客机。|
| #42 | 关窗先 `park()` 再销毁宿主；检测到无头运行时会冷重启并重新拉起应用。|
| #45、#52、#53、#60、#73 | 启动失败会记录本轮尝试、模拟器日志、加速状态和可执行修复建议，不再静默重试到无限循环。|
| #56、#61 | 区分 TCG/WHPX/GPU 参数和真实退出码；访问冲突重复出现时熔断，不继续启动更多实例。|
| #98、#125 | 便携更新校验载荷、备份、回滚和重启凭证；未确认恢复时不自动重启，避免更新死循环。|
| #100、#131 | 已有中英文 i18n 入口和语言设置；缺少词条回落中文，不宣称全量英语或越南语。|
| #102、#110 | 多开、脚本和实例隔离已有实现；分身共享运行时只读，独立 AVD、应用缓存和 ADB 服务。|
| #104 | 卸载与运行时/AVD 路径说明区分组件和用户数据，避免把大目录误认为已自动迁移。|
| #105、#106 | 摄像头、串口按后端能力表暴露；默认关闭/拒绝不支持的后端，不伪造可用。|
| #114 | 可请求客机显示模式并读回活动模式；文案明确刷新率不是应用 FPS。|
| #124 | 支持代理 URL、系统代理和镜像前缀，并在设置中显示实际来源。|

## 0.10.4 本轮新修

### #116：Windows Store 只读运行时

Store 包位于 `WindowsApps` 时，不能把包内 `runtime.dir` 当成可写目录。启动时现在先做真实写探针；只读包会按内容指纹复制到用户数据目录的 `runtime-store/<fingerprint>`，复制完成并重新核验 emulator、ADB 和系统镜像后才写入 `settings.runtime.dir`。磁盘空间不足、复制中断或包不完整都不会写入半成品，也不会覆盖用户已经选择的可写运行时。

### #5：SetParent 拒绝时的可用窗口

原生代理明确返回 `set-parent-failed`、`embed-parent-mismatch` 等拒绝原因时，应用窗口会尝试把模拟器恢复为独立窗口；独立窗口脱离失败则继续保留启动遮罩，不谎报已就绪。原始拒绝与脱离结果会保留在 `lastEmbedError` 和日志中。`emu=0` 等“没有找到窗口”仍走无头运行时恢复，不会误判为永久独立模式。

### #11：嵌入窗口快捷键

应用窗口现在支持 `Ctrl+H`（Android Home）、`Ctrl+O`（Overview/最近任务）和 `Ctrl+B`（Back），通过白名单 IPC 调用 ADB keyevent 3、187、4。快捷键只在宿主 shell 获得键盘焦点时生效；真实嵌入窗口焦点和特定游戏的快捷键冲突仍需复验。

### #111：启动窗口定位稳定化

打开应用窗口时，主界面可见就使用主界面所在显示器的工作区，否则使用光标所在显示器；主界面在应用窗口创建后立即隐藏，不再等待窗口代理完成才隐藏，减少启动时“左一下、右一下”的跳动。多显示器混合 DPI 的最终体验仍需对应硬件验收。

## 部分缓解或需要真实环境

- **#6、#15、#20、#29、#31**：诊断会区分无加速、GPU/窗口渲染冲突和超时，并提供 WHPX/AEHD/软件后端建议；没有报告者的 CPU、显卡和驱动，不能保证开机成功。
- **#7、#13、#16、#25、#65、#69、#81、#83、#90、#107**：安装、红果/抖音/番茄等特定 APK 的兼容性只能按 ABI、权限、网络和应用自身服务逐一验收；本仓库不把“能安装”写成“能正常使用”。
- **#47、#57、#62、#74、#79、#86**：项目本质仍使用 Android Emulator；运行时、镜像、网络和权限会占用磁盘与资源，README 已补充来源、权限和卸载说明。
- **#54、#55、#58、#82、#87、#89**：语言需求仍是持续补齐词条的功能项；当前中英文入口可用，西语/越南语/俄语不承诺全量覆盖。
- **#66、#77**：运行时和系统镜像体积无法消除，只能通过独立目录、清理入口、按需镜像和磁盘提示控制。
- **#98、#122**：更新回滚和 Electron/Chromium 启动边界已有防护；Windows 11 特定构建的 `STATUS_BREAKPOINT` 需要系统事件日志和最小复现，不能只靠应用层代码确认。
- **#127**：QEMU 退出码与蓝屏转储分别记录；蓝屏涉及第三方内核驱动、显卡或系统，未取得可复现转储前不归因于 ApkStart。
- **#114**：客机显示模式“请求成功”不等于应用实际 60/120 FPS，帧率仍需客机和应用测量。

## 平台或功能边界

- **#24、#88**：Linux x86_64 支持下载和独立窗口；Linux GNOME/Wayland 原生嵌入依赖不同窗口系统，当前不承诺。
- **#112**：macOS 不在当前打包目标和运行时支持矩阵中。
- **#126**：Windows ARM64 没有本版本的构建、签名和运行时资产，不能宣称支持。
- **#128**：Magisk/root 需要可刷写的客机镜像和启动链路，当前不内置、不自动安装。
- **#129**：蓝牙透传需要宿主驱动、客机协议和应用验收，当前能力表标记为不支持。
- **#85**：完整运行时可随发行包或从 Release 导入；轻量包默认按需下载，不能把运行时 ZIP 随意解压覆盖正在使用的 AVD。

## 验证边界

Node 回归覆盖上述新增模块、IPC 白名单、快捷键通道、窗口回退和路径安全。尚未在本机完成的项目包括：真实 Microsoft Store 沙箱运行、完整运行时大包复制与空间不足、混合 DPI 多显示器真人操作、真实 APK 长时间视频/游戏、Linux GNOME/Wayland、macOS、Windows ARM64、Magisk、蓝牙、蓝屏转储归因、安装升级和签名资产。发布说明会保留这些边界，不把测试夹具或本地构建当作正式 Release 证据。
