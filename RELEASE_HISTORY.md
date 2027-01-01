# 正式发布历史与交付记录

更新：2026-12-31。仅记录已核验的正式发布与实际证据；候选、失败运行不计作发布成功。

## v0.12.8 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.8)：GitHub API 显示 `published_at = 2026-12-31T12:19:45Z`，`isDraft = false`、`isPrerelease = false`。
- 类型：PATCH；Tag 为带注释 Tag `5468740e25cd62e9efce39e694574f5d5c800b66`，目标提交 `ed357e299baf5cb827bf981cfeabdbb76696f081`（PR [#52](https://github.com/yuchen0x1/apkstart/pull/52) squash 合并），发布时与远程 `main` 一致。
- [Release 流水线 52962458201](https://github.com/yuchen0x1/apkstart/actions/runs/52962458201)：版本核验、Windows Node 22/24、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名、草稿核对和正式发布全部成功；[PR #52 检查](https://github.com/yuchen0x1/apkstart/pull/52)与承接的 Dependabot [PR #51](https://github.com/yuchen0x1/apkstart/pull/51)检查全绿。
- 内容：将开发/构建工具链依赖 `js-yaml` 从 `4.3.2` 升到 `4.3.3`，修复 Dependabot 高危告警 `js-yaml: Uncontrolled Resource Consumption`（数组键转字符串未限长导致 DoS）；该包仅属 `devDependencies` 传递依赖，不进入应用运行时，`package-lock.json` 为该版本唯一实质依赖变更。v0.12.7 的 emulator 37.x 修复与 Issue #46 处理已包含。实现边界见 [CHANGELOG](CHANGELOG.md) 与 [发行说明](.github/release-notes-v0.12.8.md)。
- 分支清理：远程仅保留 `main`；Dependabot 分支 `dependabot/npm_and_yarn/js-yaml-4.3.3` 与本轮临时分支 `chore/js-yaml-4.3.3-v0.12.8` 已删除；本地仅 `main`，无开放 PR。
- Issue 处理：本仓库 [#46](https://github.com/yuchen0x1/apkstart/issues/46) 已在 v0.12.7 回复根因、修复与验证边界并关闭；当前开放 Issue 为 0。
- 本地验证：完整 `npm test` 退出码 0；`node test/release-notes-test.js` 14/14、`node test/readme-test.js` 通过、`npm run readme:check` 一致；仅锁文件变化，未改应用源码。
- 安全核查：GitHub Dependabot 开放告警 0（js-yaml 告警已随升级消除）、Code Scanning 0、Secret Scanning 0。`npm audit` 本机 40 秒超时未完成，未据此宣称 0 漏洞。

### 正式资产逐项核对

已从正式 Release 下载四项清单元数据并核对 GitHub API 的 8 项资产字节数、`sha256:` digest 与 `uploaded` 状态。`ApkStart-update.json` 使用 `src/core/release-public.pem` 验证 Ed25519 签名通过；`latest.json` 经 `verifyLatestManifest` 校验通过（version `0.12.8`，4 个程序资产，releaseNotes 与正式发布正文一致）；`SHA256SUMS`、旧版更新清单、`latest.json` 与 GitHub API 元数据逐项一致；Release 正文内隐藏清单与下载的 JSON/签名逐字节一致，旧版客户端可据此收到 v0.12.8 更新提示。便携 zip 150381719 字节（约 143.42 MiB），低于 160MiB 闸门。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.12.8-win64-portable.zip` | 150381719 | `a34da90bc0dfa65df01673b572ab28523948a5f6b1e23da42b782eacf9559f4b` |
| `ApkStart-0.12.8-Setup.exe` | 121699338 | `ca5ebdef905c6eb1c4ffed22dc6605b4b19a64a94fa4c24a422231f733be10d8` |
| `ApkStart-0.12.8-x86_64.AppImage` | 135576831 | `68f962330f3ea06ae1f64847ff7fa6e305f3beafa3c8140d149b432ab2402065` |
| `ApkStart-0.12.8-amd64.deb` | 108918700 | `197db7b9967c9b3ce3df28a7f808696798feb4bce79abd011f365ec2deee74c5` |
| `ApkStart-update.json` | 628 | `53574e321676d0d54a0bdf7ec483b72de448309ed91d1d55cbe3130ce496b7a3` |
| `ApkStart-update.json.sig` | 64 | `58215208f058e83474b1ace1280a341b5199d73505f9326c960670f343820efa` |
| `SHA256SUMS` | 384 | `5b74a0b9ed62fe4bebb74573e39e59f88349c1b1c60651f04e353e43c4881f08` |
| `latest.json` | 4908 | `f7447218ae22c0994e7b479fc37012cff346699f09972afdd124cdd0d1804a72` |

- 未下载运行安装程序，未执行真实升级，也未在报告者 Android / WHPX / GPU 或多显示器环境复验；上述结果证明构建、签名、清单与发布资产完整性，不证明安装、升级、回滚或设备运行成功。

## v0.12.7 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.7)：GitHub API 显示 `published_at = 2026-12-31T12:06:01Z`，`isDraft = false`、`isPrerelease = false`。
- 类型：PATCH；Tag 为带注释 Tag `14edaf078408a2e44b1f6f0959697e5df354d74b`，目标提交 `864fdc4c33c4652d870703c4b110f4cd51fa37b6`（PR [#50](https://github.com/yuchen0x1/apkstart/pull/50) squash 合并），发布时与远程 `main` 一致。
- [Release 流水线 52960489379](https://github.com/yuchen0x1/apkstart/actions/runs/52960489379)：版本核验、Windows Node 22/24、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名、草稿核对和正式发布全部成功；[PR #50 检查](https://github.com/yuchen0x1/apkstart/pull/50)最终全绿（首次运行 Windows/Node 22 在既有时序用例 `test/sync-boundary-test.js` 上偶发失败，重跑通过；本版未改 `src/core/sharer.js` 或该用例）。
- 内容：修复 Issue #46。根因一：Android Emulator 37.x 官方移除纯软件模拟（TCG），旧实现仍以 `-accel off` + `ANDROID_I_WANT_MY_TCG=yes` 重试，37.4.5（Canary）与 37.3.10（stable）在多种 GPU 后端/核数/开关下均在开机瞬间以 `3221225477`（`0xC0000005`）退出，37.4.5 转储为空指针解引用；根因二：`resolveEmulatorUrl()` 取 SDK 索引首个 emulator 包，默认装成排在前面的 Canary（报告者 serial `EMULATOR37X4X4X0` = Canary 37.4.4）。修复：`supportsSoftwareTcg()` 识别 37.x，`planVariants()` 不再生成 `accel:'off'` 档（无加速时落到 `ACCEL` 诊断与一键开启硬件加速），`pickStableEmulator()` 只选 `channel-0` 官方稳定版，`ACCEL`/`TCG_CRASH`/`EMULATOR_CRASH_LOOP` 修复方案新增「重装为稳定版运行时」。实现边界见 [CHANGELOG](CHANGELOG.md) 与 [发行说明](.github/release-notes-v0.12.7.md)。
- 分支清理：远程仅保留 `main`；临时分支 `fix/issue-46-tcg-emulator-37-v0.12.7` 已删除，本地仅 `main`，无开放 PR。
- Issue 处理：已在 [#46](https://github.com/yuchen0x1/apkstart/issues/46) 回复根因、v0.12.7 修复内容、操作建议与验证边界，并以 completed 关闭（`closedAt = 2026-12-31T12:06:58Z`）。
- 本地验证：完整 `npm test` 退出码 0；`node test/auto-test.js` 119 通过、`node test/engine-test.js` 39 通过、`node test/repair-test.js` 20 项全过、`node --test test/snapshot-partition-safety-test.js` 83/83；`release-notes-test` 14/14、`readme-test` 8 通过、`readme:check` 一致。PowerShell 受本机执行策略限制的脚本用例按原样跳过，未计为通过。
- 安全核查：发布时 GitHub Dependabot、Code Scanning、Secret Scanning 开放告警均为 0；随后由 Dependabot 派生的 js-yaml 告警已在 v0.12.8 修复。`npm audit` 本机因网络未完成，未据此宣称 0 漏洞。
- 未在报告者 Windows 10 / i5-6500（未启用硬件加速）环境复验；本版不宣称纯软件模拟可用，硬件加速仍是 x86_64 镜像的启动前提。

### 正式资产逐项核对

已从正式 Release 下载四项清单元数据并核对 GitHub API 的 8 项资产字节数、`sha256:` digest 与 `uploaded` 状态。`ApkStart-update.json` 使用 `src/core/release-public.pem` 验证 Ed25519 签名通过；`latest.json` 经 `verifyLatestManifest` 校验通过（version `0.12.7`，4 个程序资产，releaseNotes 与正式发布正文一致）；`SHA256SUMS`、旧版更新清单、`latest.json` 与 GitHub API 元数据逐项一致；Release 正文内隐藏清单与下载的 JSON/签名逐字节一致，旧版客户端可据此收到 v0.12.7 更新提示。便携 zip 150381719 字节（约 143.42 MiB），低于 160MiB 闸门。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.12.7-win64-portable.zip` | 150381719 | `0226f5ec3c3729f55329221f1f9b123632125bfc0f1cdac0be074900ce60e3fd` |
| `ApkStart-0.12.7-Setup.exe` | 121699266 | `cac55e7dbaf71b32290737241a2cd42ff25e93e4a79279cacf23d3ed88d3d01f` |
| `ApkStart-0.12.7-x86_64.AppImage` | 135576882 | `24fa1e8e194479725ed36b3ed970745f88eca12a1d412d87502c1e95f0d67025` |
| `ApkStart-0.12.7-amd64.deb` | 109256940 | `ca912084f5ceeb68efd8a56ab04693078ff8806adf6028252eec8fb2f537c22d` |
| `ApkStart-update.json` | 628 | `b1267b707a910c8b62ce8a9e5cc01fa774df3f3d060f9049ff183c63833142e9` |
| `ApkStart-update.json.sig` | 64 | `0cd5c1460489822d79eab4a5bc7272389e1f6c34621e2a19011996f14dcbdbbb` |
| `SHA256SUMS` | 384 | `0d9ec1b1bad4b6d5e1e9185599135a30debdcf664271909f378b5e16bced47a7` |
| `latest.json` | 6205 | `00f981d7ecd51a65564f532d3b8cd8b8752f9f9271c8728209ca45b4fa5240c7` |

- 未下载运行安装程序，未执行真实升级；上述结果证明构建、签名、清单与发布资产完整性，不证明安装、升级、回滚或设备运行成功。

## v0.12.6 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.6)：GitHub API 显示 `published_at = 2026-12-30T15:02:45Z`，`isDraft = false`、`isPrerelease = false`。
- 类型：PATCH；Tag 为带注释 Tag `553eba21724412c7fcfbe4589deac42818ab06df`，目标提交 `9ae5861a81e44343cd860f63fa07128bb8de7a77`（PR [#49](https://github.com/yuchen0x1/apkstart/pull/49) squash 合并），发布时与远程 `main` 一致。
- [Release 流水线 52774769754](https://github.com/yuchen0x1/apkstart/actions/runs/52774769754)：版本核验、Windows Node 22/24、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名、草稿核对和正式发布全部成功；[PR #49 检查](https://github.com/yuchen0x1/apkstart/pull/49)的 CI、CodeQL、Dependency review 与 UI 夹具均通过。
- 内容：全量复核上游 142 条开放 Issue 并分类记录（60 条已有代码/测试覆盖、37 条部分覆盖或待复验、35 条平台/功能边界、10 条信息不足或应用/硬件特异）；新增 `DATA_CORRUPT`、`SNAPSHOT_PENDING`、`ADB_OFFLINE`、`EMULATOR_FASTFAIL` 启动诊断，快照锁清理覆盖 `snapshot.lock.lock`。未改变数据格式或 Android 运行时；实现边界见 [CHANGELOG](CHANGELOG.md)、[发行说明](.github/release-notes-v0.12.6.md) 与 [上游问题审计](docs/UPSTREAM-ISSUES-AUDIT.md)。
- 分支清理：远程仅保留 `main`，本轮临时分支已删除；本地无额外分支，无开放 PR。
- Issue 处理：上游 142 条问题均按代码/测试、部分覆盖、平台边界与信息不足分类，未在报告者设备复验 #175、#196、#212、#213、#219，不宣称已彻底根治，也未关闭未复验问题；本仓库 [#46](https://github.com/yuchen0x1/apkstart/issues/46)（TCG 访问冲突）仍无法复现，保持开放。
- 本地验证：完整 `npm test` 退出码 0；`node test/auto-test.js` 118/118、`node --test test/runtime-data-safety-test.js` 89/89；`npm run readme:check` 与 release-notes 相关测试通过。PowerShell 受本机执行策略限制的脚本用例按原样跳过，未计为通过。
- 安全核查：GitHub Dependabot、Code Scanning、Secret Scanning 开放告警均为 0；本轮未改依赖。`npm audit` 因本机访问 npm registry 的 TLS 连接未完成，未据此宣称 0 漏洞。

### 正式资产逐项核对

已从正式 Release 下载四项清单元数据并核对 GitHub API 的 8 项资产字节数、`sha256:` digest 与 `uploaded` 状态。`ApkStart-update.json` 使用 `src/core/release-public.pem` 验证 Ed25519 签名通过；`latest.json` 经 `verifyLatestManifest` 校验通过（version `0.12.6`，4 个程序资产，releaseNotes 与正式发布正文一致）；`SHA256SUMS`、旧版更新清单、`latest.json` 与 GitHub API 元数据逐项一致；Release 正文内隐藏清单与下载的 JSON/签名逐字节一致，旧版客户端可据此收到 v0.12.6 更新提示。便携 zip 150379679 字节（约 143.41 MiB），低于 160MiB 闸门。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.12.6-win64-portable.zip` | 150379679 | `1d8408fe437c5ff77c0025a5d725d37f92e5c763842d14ddaef714ed707adf57` |
| `ApkStart-0.12.6-Setup.exe` | 121697664 | `7fac9be0b001ea127a7a38f17db9cbdb019d9b645846feff27e09edec30ec3a3` |
| `ApkStart-0.12.6-x86_64.AppImage` | 135576834 | `f7479f0d22e72453f775557c7493d33b3781023890c15970c256e3b9dde1c8fb` |
| `ApkStart-0.12.6-amd64.deb` | 109254204 | `51dba33f67b40a258311f32fb143ca2cdaa52654821c9d9c937f5431492ed099` |
| `ApkStart-update.json` | 628 | `ac4a0d3e0897fe768f18971227d26e760c5eb18928affbe70e7f99c3c0967f8a` |
| `ApkStart-update.json.sig` | 64 | `363de771265a22f15de42f6a43ae038d0c149020c7a45353085e31677ab739ff` |
| `SHA256SUMS` | 384 | `2ac73461568a2f2675bd813a69104d0f3ef5e2b0b5e2a7d81b1a0a575722c6d5` |
| `latest.json` | 6964 | `df4874d5ae6d477f16b5e0a753c8776317102f602bcce4747a71a60138389f35` |

- 未下载运行安装程序，未执行真实升级，也未在报告者 Android / WHPX / GPU 或多显示器环境复验；上述结果证明构建、签名、清单与发布资产完整性，不证明安装、升级、回滚或设备运行成功。

## v0.12.5 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.5)：GitHub API 显示 `published_at = 2026-12-30T14:43:42Z`，`isDraft = false`、`isPrerelease = false`。
- 类型：PATCH；Tag 为带注释 Tag `5157d4f5c2d801052f3a9dd620b736476b1fcfdb`，目标提交 `12aafd701bff7fabb8022f26d8cf2b556f7937ed`（PR [#48](https://github.com/yuchen0x1/apkstart/pull/48) squash 合并），发布时与远程 `main` 一致。
- [Release 流水线 52771541336](https://github.com/yuchen0x1/apkstart/actions/runs/52771541336)：版本核验、Windows Node 22/24、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名、草稿核对和正式发布全部成功；[PR #48 检查](https://github.com/yuchen0x1/apkstart/pull/48)的 CI、CodeQL、Dependency review 与 UI 夹具均通过。
- 内容：修复 Android `/data` ext4 扩容前未检查、FBE 标记恢复不稳定、旧 qcow2 覆盖层风险与启动日志误诊——已有 userdata 与新建 seed 在 `resize2fs` 前统一执行 `e2fsck -fy`（接受离线状态 0/1/2）；ext4 容量不足且存在 `.qcow2` 时失败关闭、不改基础镜像也不删除覆盖层；诊断新增 `DATA_PARTITION_FULL` 并收紧 `SNAPSHOT`。实现边界见 [CHANGELOG](CHANGELOG.md)、[发行说明](.github/release-notes-v0.12.5.md) 与 [上游问题审计](docs/UPSTREAM-ISSUES-AUDIT.md)。
- 分支清理：远程仅保留 `main`；已合并的临时分支 `fix/upstream-217-data-safety-v0.12.5`（本地与远程）已删除。
- Issue 处理：上游 [#217](https://github.com/RoutineMiku/apkstart/issues/217) 为部分覆盖、未在报告者设备复验；上游 [#219](https://github.com/RoutineMiku/apkstart/issues/219) 已有退出清理与所有权保护但缺少现场信息，未新增修改；上游 [#218](https://github.com/RoutineMiku/apkstart/issues/218) 仅截图、信息不足；本仓库 [#46](https://github.com/yuchen0x1/apkstart/issues/46)（TCG 访问冲突）尚未复现，保持开放并保留维护者排查回复。未关闭任何未复验问题。
- 本地验证：完整 `npm test` 退出码 0；`node --test test/snapshot-partition-safety-test.js` 83/83、`node test/auto-test.js` 117/117；`npm run readme:check`、`node --test test/release-notes-test.js test/readme-test.js` 通过。PowerShell 受本机执行策略限制的脚本用例按原样跳过，不计为通过。
- 安全核查：GitHub Dependabot、Code Scanning、Secret Scanning 开放告警均为 0；本轮未改依赖。`npm audit` 因本机访问 npm registry 的 TLS 连接未完成，未据此宣称 0 漏洞。

### 正式资产逐项核对

已从正式 Release 下载四项清单元数据并核对 GitHub API 的字节数、`sha256:` digest 与 `uploaded` 状态。`ApkStart-update.json` 使用 `src/core/release-public.pem` 验证 Ed25519 签名通过；`latest.json` 经 `verifyLatestManifest` 校验通过（version `0.12.5`，4 个程序资产），各项大小、SHA-256 与 `SHA256SUMS`、GitHub API 及下载链接逐项一致，旧版客户端可据此收到 v0.12.5 更新提示。便携 zip 150378643 字节（约 143.41 MiB），低于 160MiB 闸门。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.12.5-win64-portable.zip` | 150378643 | `6abd70f228d25cad8b17acd0e3755a8a930f8d3dc49487df5477f64352c292ef` |
| `ApkStart-0.12.5-Setup.exe` | 121696817 | `33513ca8706594dfd40f18457c62523bf8198023eff9d07ffe9b8c2fd592b8f7` |
| `ApkStart-0.12.5-x86_64.AppImage` | 135572756 | `f0483128e5715599e63777db7d6725e56c45c87963c7798aefeef1493efe65b5` |
| `ApkStart-0.12.5-amd64.deb` | 109252844 | `9a7067100755d2b029bf1d90b5a8645cb404cf03762640baf631f7e35333e2cf` |
| `ApkStart-update.json` | 628 | `1f8a3b2da073983067cb0b76f989c50e4bebdadc2bbb9232410881afb3af6552` |
| `ApkStart-update.json.sig` | 64 | `942ee493a43a6f613527d408717a2ffa18277424913b63b3f6c0b0c02fde4249` |
| `SHA256SUMS` | 384 | `2265f7a154adc1a0e74e7702cb3fa3aaec20c0bd02ff1f0a5c56c496a06d94e3` |
| `latest.json` | 6412 | `90e92506cb9cfba45868dded4a68de352324f2ed8222b91b1353e0136adad2e6` |

- 未下载运行安装程序，未执行真实升级，也未在报告者 Android 34 / WHPX / swangle 环境或 #46 的 TCG 环境复验；上述结果证明构建、签名、清单与发布资产完整性，不证明安装、升级或设备运行成功。

## v0.12.4 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.4)：GitHub API 显示 `published_at = 2026-12-30T13:30:26Z`，`isDraft = false`、`isPrerelease = false`。
- 类型：PATCH；Tag 为带注释 Tag `7a1bc953f7c39139e4f857f0081273185c0bb08d`，目标提交 `b898d674f60d11b73b1064d2e626544123f5d620`，发布时与远程 `main` 一致。
- [Release 流水线 52759039643](https://github.com/yuchen0x1/apkstart/actions/runs/52759039643)：版本核验、Windows Node 22/24、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名、草稿核对和正式发布全部成功。
- 内容：修复 Dependabot 告警中的 `tar` 高危解包与 `semver` 7 ReDoS（`tar` 固定 `8.2.3`、`semver` 7 → `7.8.6`、Electron 45.8.2 合并 PR #43）；删除无引用的只读每周分支审计工作流 `.github/workflows/branch-governance.yml`，其余 CI/UI/Release/CodeQL/Dependency review 保持不变。实现边界见 [CHANGELOG](CHANGELOG.md) 与 [发行说明](.github/release-notes-v0.12.4.md)。
- 分支清理：远程仅保留 `main`；本地临时分支 `fix/security-dependencies-0.12.4` 与已合并的 Dependabot 远程跟踪分支已删除。
- Issue 处理：[#44](https://github.com/yuchen0x1/apkstart/issues/44)（ADB 恢复失败，v0.12.3 修复）与 [#38](https://github.com/yuchen0x1/apkstart/issues/38)（第二次打开卡死，v0.12.2/0.12.3 修复）已附修复说明并关闭；[#46](https://github.com/yuchen0x1/apkstart/issues/46)（TCG 访问冲突）未能复现，已给出开启硬件加速的排查步骤并保留开启。
- Tag 推送后的 CI 失败仅来自 `test/system-install-safety-test.js` 首例 100ms 等待窗口过短（Windows Node 24 上先触发超时返回），随后的 `d61b878` 将窗口放宽到 10s，[CI 52760507356](https://github.com/yuchen0x1/apkstart/actions/runs/52760507356) 全绿、CodeQL 成功；Tag 与 Release 未移动。

### 正式资产逐项核对

`ApkStart-update.json` 使用 `src/core/release-public.pem` 验证 Ed25519 签名通过，`latest.json` 经 `verifyLatestManifest` 校验通过（version `0.12.4`，4 个资产），说明旧版本客户端可获取到 v0.12.4 更新提示。四项程序资产 digest、`SHA256SUMS` 与 GitHub API 元数据逐项一致；便携 zip 150377648 字节（约 143.41 MiB），低于 160MiB 闸门。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.12.4-win64-portable.zip` | 150377648 | `caccd2aa4163c30ecbf1cb7161787def595c2a19e35424aae4640515bace4a83` |
| `ApkStart-0.12.4-Setup.exe` | 121695853 | `0843f05a5e320dfe007df282e3970b644dfe9bbd18f5281ce4cb08d43e8273af` |
| `ApkStart-0.12.4-x86_64.AppImage` | 135572756 | `55848c8ff7a10ddb9b60cb4e68d09ec9a8fd37e4460ad40b877acba7e0e78025` |
| `ApkStart-0.12.4-amd64.deb` | 109253056 | `789904582ff7721ce30b93db595c4c2dd61b288f86eecc10466604184e7828cd` |
| `ApkStart-update.json` | 628 | `e913be0bde4f2f9c3806f826d3046d4463145fc4e5e93b58b1e52ba45fb878e3` |
| `ApkStart-update.json.sig` | 64 | `96890667fc304737b3e0efc4a15fefe86ae73f475cda63eba8eb2be279b2d5c9` |
| `SHA256SUMS` | 384 | `ffd10677a8ecca0d1771b036ec0bd9ea25e470fe987683a6e16c2890adffcc10` |
| `latest.json` | 4774 | `1f35cfbee4ba5aefd7b157a7398c75ad558993faa1d44c26f55c3e43f2fc7cd2` |

- 本地验证：`npm test` 首轮 116/117（`test/auto-test.js` 一项因本机缺少 Electron 二进制失败，属环境问题），补装后 `auto-test` 117/117 通过；`node build/check-no-images.js --git`、`npm run readme:check` 通过；修改后 `system-install-safety-test.js` 连跑 3 次通过。
- 未下载运行安装程序，也未执行真实升级或在本机复验 #46 的 TCG 环境；上述结果证明构建、签名与发布资产完整性，不证明安装、升级或设备运行成功。

## v0.12.3 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.12.3)：GitHub API 显示 `published_at = 2026-12-19T14:32:34Z`，`isDraft = false`、`isPrerelease = false`。
- 类型：PATCH；Tag 为带注释 Tag `a970d47fa979bad2dbbbd522601cc33f734506f5`，目标提交 `ba89c0e87d20adf3dea2b40e61ffe4a6fb636dbb`（PR [#45](https://github.com/yuchen0x1/apkstart/pull/45) squash 合并），与远程 `main` 一致。
- [Release 流水线 50498684471](https://github.com/yuchen0x1/apkstart/actions/runs/50498684471)：版本核验、Windows Node 22/24、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名、草稿核对和正式发布全部成功。
- 本版修复 open issue [#44](https://github.com/yuchen0x1/apkstart/issues/44)（ADB 服务恢复失败 / ECONNREFUSED 5044：真实回环握手判定就绪、端口抢占退避重试、注册失败分类重启），并同步上游 0.6.7 的安装降级、JNI 误诊、WinAgent 回环鉴权与 ZIP 解压上限修复，同时修复 0.12.2 合并后主分支单测夹具回归。实现边界见 [CHANGELOG](CHANGELOG.md)、[发行说明](.github/release-notes-v0.12.3.md) 与 [上游问题审计](docs/UPSTREAM-ISSUES-AUDIT.md)。

### 正式资产逐项核对

已从正式 Release 下载四项清单元数据，并核对 GitHub API 返回的字节数、`sha256:` digest 与 `uploaded` 状态。`ApkStart-update.json` 使用 `src/core/release-public.pem` 验证 Ed25519 签名通过，`latest.json` 经 `verifyLatestManifest` 校验通过；四项程序资产 digest 与 `SHA256SUMS` 及清单逐项一致；便携 zip 143.16 MiB，低于 160MiB 闸门。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.12.3-win64-portable.zip` | 150112797 | `f1af433853d102f22a01f9788395bcacb1eeefb94c19204b76d802940c78273d` |
| `ApkStart-0.12.3-Setup.exe` | 121490121 | `ca1c1f28d9983b902dfcc21e6c6c4fa7c98e2c2f8b4af98bea53b86ecdb0a545` |
| `ApkStart-0.12.3-x86_64.AppImage` | 135470901 | `6e3d0539b42827d1ffecccc55c065a982a5699b0821b6c4c669c44f96a961ece` |
| `ApkStart-0.12.3-amd64.deb` | 109221056 | `428799efbbe7f71c6b45ade339423d71251c3545a529ea2e89d36743e14841ed` |
| `ApkStart-update.json` | 628 | `f870334489c54392a4ca928da0e6ae324af6187fe1137244e05a17e1ef50e5e6` |
| `ApkStart-update.json.sig` | 64 | `d0bddb4914e76f2da5b7240ccd620c9838d929f337867d113ebd90204fe6a9b7` |
| `SHA256SUMS` | 384 | `ce0a2abff5440e5e8fc82d4a66deb50184bef702a5e5a895abad73ef92c42bf3` |
| `latest.json` | 7377 | `7bcc3ff02b6f29bffa3088a7a24d902388dd0020ad71d618130aad21c4f7f265` |

- 本地验证：`ELECTRON_OVERRIDE_DIST_PATH` 占位下完整 `npm test` 退出码 0；Windows PowerShell 代理/所有权/钩子/原生窗口脚本测试通过。真实 Electron 打包与界面验证由上述发布流水线完成。
- 未下载并运行安装程序或执行真实升级，未在 issue #44 报告者机器或真实 Android 客机/WHPX/GPU 环境复验；上述结果证明构建、签名与发布资产完整性，不证明安装、升级、回滚或设备运行成功。上游提交 `20b891b`（F11 独立窗口）未移植，上游 #209 NSIS 自更新与本仓库实现不同未在真实升级验证。

## v0.10.7 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.10.7)：GitHub API 显示 `published_at = 2026-11-23T08:58:36Z`，`isDraft = false`、`isPrerelease = false`。
- 类型：PATCH；Tag 为带注释 Tag `62046ce7ae4f8cb2a407da7b637545a15f64c86d`，目标提交 `b96630b4288cc4010ccc984bdf20472a2a16e035`，与远程 `main` 一致。
- [Release 流水线 45142252115](https://github.com/yuchen0x1/apkstart/actions/runs/45142252115)：版本核验、Windows Node 20/22、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名与正式发布全部成功。
- 本版修复短剧类应用首页黑屏、`netsimd` 控制台黑窗未隐藏、远程控制客户端与全局鼠标钩子冲突，并加固私有 ADB 监听规格回退；实现边界见 [CHANGELOG](CHANGELOG.md) 与 [发行说明](docs/releases/release-notes.md)。

### 发布资产清单

| 资产 | 字节数 |
| --- | ---: |
| `ApkStart-v0.10.7-win64-portable.zip` | 149998606 |
| `ApkStart-0.10.7-Setup.exe` | 121382608 |
| `ApkStart-0.10.7-x86_64.AppImage` | 135180344 |
| `ApkStart-0.10.7-amd64.deb` | 109068568 |
| `ApkStart-update.json` | 628 |
| `ApkStart-update.json.sig` | 64 |
| `SHA256SUMS` | 384 |

- 本次未下载并运行任何安装程序或执行真实升级，也未在真实 Android 客机、WHPX 主机或向日葵远程会话上复测；上述结果只证明构建与发布流程成功，不证明安装、升级、回滚或设备运行成功。

## v0.10.5 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.10.5)：GitHub API 显示 `published_at = 2026-11-23T02:04:43Z`，`isDraft = false`、`isPrerelease = false`。
- 类型：PATCH；Tag 为带注释 Tag `f89d0fe7f431e9d5d3240fdedbda61417e62ad23`，目标提交 `11cbaf2b78fa25702b07fba2ff736eae334a8329`，发布时与远程 `main` 一致；随后仅追加本证据文档提交 `01418448ae88bd0dcb01a2c22f2e581067d1c3c9`，Tag 未移动。
- [Release 流水线 45097567562](https://github.com/yuchen0x1/apkstart/actions/runs/45097567562)：版本核验、Windows Node 20/22、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名、草稿核对和正式发布全部成功。
- 本版落地设置读取缓存和生态研究记录；实现边界与测试证据见 [CHANGELOG](CHANGELOG.md) 和 [生态研究](docs/ECOSYSTEM-RESEARCH-0.10.5.md)。

### 正式资产逐项核对

以下 7 项资产已从正式 Release 下载到独立临时目录。本地大小与 GitHub API 元数据一致；四项程序资产与更新清单、`SHA256SUMS` 逐项一致；更新清单使用客户端公钥 `src/core/release-public.pem` 验证 Ed25519 签名。Release 正文中的隐藏清单与下载的 JSON/签名文件逐字节一致。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.10.5-win64-portable.zip` | 149997404 | `9367ac6b8d8c72dde70fcd6a2f88f230dab8168bcd6c1bb1161d8347b2c999c5` |
| `ApkStart-0.10.5-Setup.exe` | 121381632 | `bf77a20a9374cdec60a7ca8e9cc7254ffa46e6105f4d1ec5a5f7c599794fc34f` |
| `ApkStart-0.10.5-x86_64.AppImage` | 135180314 | `7671a4b2ccbf975b79195a34c8eaccd7e98342e7574eb0f4e1815699ae1d9353` |
| `ApkStart-0.10.5-amd64.deb` | 109244360 | `653d601aa16a8de21c36f51b66127735ad65ca166e4bade286ec9fb69d46bd4d` |
| `ApkStart-update.json` | 628 | `063204cbaaaabcf874d220c0aea0c3bdfecfd0f5267451a79fd4389cb5175339` |
| `ApkStart-update.json.sig` | 64 | `ea3023a602c9d1d1b8776ca7ca1876644c21995b6a5f02ef09eac1b508e3ba69` |
| `SHA256SUMS` | 384 | `e95fdd42a1ca0906cf72fbb76b3c914ff24e685194890b8c902a470889bc9f41` |

- 未执行任何下载的安装程序或真实升级；上述结果证明发布资产完整性和清单签名，不证明安装、升级、回滚或设备运行成功。
- 安装包仍未配置 Authenticode 证书；真实 Android 客机/GPU、长时间视频流、断电恢复、混合 DPI、多实例压力和签名发布者身份仍需对应环境验收。

## v0.10.4 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.10.4)：非草稿、非预发行，GitHub API `published_at = 2026-11-23T01:25:25Z`。
- 类型：PATCH；发布源码提交 `c03aeec87bba63ee4b06cbac062285d97a968a2b`，发布时 `v0.10.4` Tag 与 `main` 同一提交；随后仅追加本记录文档提交 `fa0f959b9e901e8c06994e95e91231079694999f`，未移动 Tag。
- [Release 流水线 45093871022](https://github.com/yuchen0x1/apkstart/actions/runs/45093871022) 与 [main CI 45093854604](https://github.com/yuchen0x1/apkstart/actions/runs/45093854604)：版本核验、Windows Node 20/22、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名、草稿核对和正式发布全部成功。
- 上游开放 Issue 审计覆盖当前 92 项；本版落地修复 [#116](https://github.com/RoutineMiku/apkstart/issues/116)（Microsoft Store 只读运行时暂存）、[#5](https://github.com/RoutineMiku/apkstart/issues/5)（SetParent 拒绝后的独立窗口回退）、[#11](https://github.com/RoutineMiku/apkstart/issues/11)（嵌入窗口 Home/Overview/Back 快捷键）和 [#111](https://github.com/RoutineMiku/apkstart/issues/111)（多显示器启动跳动）。其余平台、硬件、真实 APK/设备和蓝屏归因边界未冒充为已修复，详见 [上游问题审计](docs/UPSTREAM-ISSUES-AUDIT.md)。

### 正式资产逐项核对

以下信息来自正式 Release API；7 项资产已下载至独立临时目录。本地验证了更新清单 Ed25519 签名、公钥 `src/core/release-public.pem`、四项程序资产与 `SHA256SUMS` 的逐项一致性，并与 GitHub API 返回的字节数、`sha256:` digest 和 `uploaded` 状态一致。未执行任何安装程序或真实升级。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.10.4-win64-portable.zip` | 149997185 | `a905b03ba217f6a766aebdeb1cd5a2447f02e5d42ddd829d8863045abbae98b0` |
| `ApkStart-0.10.4-Setup.exe` | 121381077 | `9f0261cccf4fe6d59926edd745f4b23c8e120bfe975c8ff557aca3c7456c11bb` |
| `ApkStart-0.10.4-x86_64.AppImage` | 135180341 | `11ad55b1384371eb0364276ae572a3775df1c4c975bd316539b6d328606068d2` |
| `ApkStart-0.10.4-amd64.deb` | 109068196 | `df07b6d74cc39ebe954fb1d5bf2fdec6e93449b27e50d5bf490a00d3856351c2` |
| `ApkStart-update.json` | 628 | `2f7b1cd22a17715037fc1fe66f782777101d06d131b1760b86e35ac3efc49705` |
| `ApkStart-update.json.sig` | 64 | `88aeba61e3091ce6b243ba8ed33b6de9f47db765531f5049eb87bbbe5c91619e` |
| `SHA256SUMS` | 384 | `9e858aea911d1a0b73d1695fcb1c696bc2548c7c387faeb5591ac388f67c1961` |

- 本地 `npm test`、`npm run pack`、`npm run build:exe` 和 `npm run test:packaged` 均通过；PowerShell 原生窗口行为夹具因本机执行策略跳过，CI 的 Windows/Linux 测试与 UI 夹具均成功。
- 安装包未配置 Authenticode 证书；真实 Microsoft Store 沙箱、完整运行时复制、混合 DPI 多显示器、真实 APK 快捷键焦点、安装升级/回滚和签名发布者身份仍未在本轮宣称验收。

## v0.10.3 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.10.3)：非草稿、非预发行，GitHub API `published_at = 2026-11-23T00:40:23Z`。
- 类型：PATCH；源码提交 `f413d5b820d8768fc605206efd19c17ac8680424`，`v0.10.3` Tag 与 `main` 同一提交。
- [Release 流水线 45089589127](https://github.com/yuchen0x1/apkstart/actions/runs/45089589127)：版本核验、Windows Node 20/22、Linux Node 22、双平台 Electron UI、Windows portable/NSIS、Linux AppImage/deb、清单签名与草稿核对全部成功。
- 议题 [#18](https://github.com/yuchen0x1/apkstart/issues/18)（Windows 私有 ADB listen spec）和 [#13](https://github.com/yuchen0x1/apkstart/issues/13)（视频渲染卡顿）已回复修复并关闭；#13 的真实 Android 视频流帧率和音画同步仍需报告者机器复验。

### 正式资产逐项核对

以下信息来自正式 Release API；下载的更新清单、签名和 `SHA256SUMS` 已在本地用 `src/core/release-public.pem` 验签，并确认清单内四项程序资产与 `SHA256SUMS` 逐项一致。未执行任何安装程序或真实升级。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.10.3-win64-portable.zip` | 149993676 | `d0be85ab18090a0e8af5ccd9f4981349284479206407bb3c044eabdb4df94bac` |
| `ApkStart-0.10.3-Setup.exe` | 121377969 | `ae1420198e24a487c940000bdd666094876c833fb4cb45f41d8a0e70a3e5a03c` |
| `ApkStart-0.10.3-x86_64.AppImage` | 135176270 | `ba783d306db88461f1c6e4935695e32223376be4066e91b8e15e1fd6d763e233` |
| `ApkStart-0.10.3-amd64.deb` | 109071932 | `214c1211e525104be1161de04bcf4e0680c9baab0821cb0284fcda78ed6ae893` |
| `ApkStart-update.json` | 628 | `f739aa99f219ff6936be6520013fe991301587f2a3e88721a2854e2ec01d854d` |
| `ApkStart-update.json.sig` | 64 | `631df36a32a55234428a0cf92132ec1d6f62c3550cd61300000dc170ec18ed3e` |
| `SHA256SUMS` | 384 | `35acc0674cb9fa8d797ee27715519a8888d1425b58c3ecdaae8276aa3cf63674` |

- 本地 `npm test` 通过；现有 PowerShell 原生窗口夹具因本机执行策略被跳过，CI 的 UI 与跨平台测试均成功。真实 Android 客机、视频流、安装升级、回滚和 Authenticode 签名未在本轮宣称已验收。

## v0.9.2 · 已正式发布并核验

- [正式 Release](https://github.com/yuchen0x1/apkstart/releases/tag/v0.9.2)：非草稿、非预发行，GitHub API `published_at = 2026-11-20T19:05:44Z`。
- 类型：PATCH；基线 `v0.9.1` / `accb6ca`。
- 内容：Windows 更新结果严格校验、独立备份、恢复权限预检、失败载荷保护、持久化自动重试限制、真实回滚通知及 BOM 兼容。
- [PR #14](https://github.com/yuchen0x1/apkstart/pull/14) 最终验收 head：`a34ccb94cd05146055aedba7a81a7602178c8745`。Windows Node 20/22、Linux Node 22 的 [CI 44797597010](https://github.com/yuchen0x1/apkstart/actions/runs/44797597010) 与[依赖审查 44797596942](https://github.com/yuchen0x1/apkstart/actions/runs/44797596942) 全通过后合并。
- main 的 squash/Tag 源码提交：`6c1b6a288e1b1e821bd2a93fd53b8d74d9cc1369`。与验收 head 文件树完全相同；唯一 `v0.9.2` Tag 的 peeled commit 与之相符。
- [Release 流水线 44798205362](https://github.com/yuchen0x1/apkstart/actions/runs/44798205362)：版本/主分支归属、Windows Node 20/22、Linux Node 22、portable/NSIS/AppImage/deb、清单签名、草稿核对和公开全部成功。[合并后 main CI 44798028579](https://github.com/yuchen0x1/apkstart/actions/runs/44798028579) 也通过。
- 本地：Windows 全量再次退出 0（更新器 56/0，含实际短名成功/恢复与 ACL 拒绝/恢复读回）；Linux 冻结代码树全量退出 0（更新器 42/0，Windows 专属执行跳过）；Electron 冒烟 20/0。fixture UI 与真实运行环境的边界见 [PROJECT_STATUS.md](PROJECT_STATUS.md)。

### 正式资产逐项核对

以下 7 项均从正式 Release 逐文件下载至独立新空目录，本地大小与 SHA-256 均等于 GitHub REST 元数据。未执行任何下载程序。

| 资产 | 字节数 | SHA-256 |
| --- | ---: | --- |
| `ApkStart-v0.9.2-win64-portable.zip` | 149909919 | `bf8b3cdb2acd28f654ba429e66b5f6b750caef568ee48f81c7d296ca64776daa` |
| `ApkStart-0.9.2-Setup.exe` | 121207451 | `13e57fbb2f2cd7fab3a4627c624d0b41e011122838482935ba5077797e1d310d` |
| `ApkStart-0.9.2-x86_64.AppImage` | 134937664 | `8abf1c8ad88b35146be8a73b0eceebc0ce8eee8c274a27ba7c2f3e2238c3b457` |
| `ApkStart-0.9.2-amd64.deb` | 109041956 | `02bc07217ee14e32892e1fa837e4982e533975df24fd976548b01c70a6f89d80` |
| `ApkStart-update.json` | 623 | `7b4fe26204966f1cbaa5bcbb2010616a0a8be6130ae39b7883a0798b3b9f0238` |
| `ApkStart-update.json.sig` | 64 | `40f35fdc57f79fd156e2e2c271df67ed15bb8202e93a1e84eddc54dc819d3f22` |
| `SHA256SUMS` | 380 | `361921469b59511e7ea143a5478814fc048bd031203d9c5eb3a19f56aedb6f2a` |

- 四个程序包的大小/摘要与 Ed25519 签名清单精确匹配，验签使用客户端随附公钥 `src/core/release-public.pem`。
- 下载的 JSON/原始签名与发行说明隐藏清单逐字节一致；签名清单精确包含四个唯一程序资产，SHA256SUMS 也精确覆盖四项，拒绝重复/额外/漏项。
- Portable ZIP 内部 `resources/app/package.json` 为 `apkstart@0.9.2`。
- deb 的 Package/Version 为 `apkstart` / `0.9.2`，并从数据 tar 流读取内部 package 版本 0.9.2；AppImage 只用 `unsquashfs -cat` 读取内部 package，版本 0.9.2（SquashFS offset 188392）。
- NSIS 只读取 PE 资源，ProductVersion/FileVersion 均为 `0.9.2`。这不是实际安装成功证明，也不是 Authenticode 签名。
- Portable 正式 ZIP 约 142.97 MiB，160 MiB 门禁通过。后续文档回填不移动 Tag，不重新发布或重复打包该版本。

### 失败运行没有被掩盖

- 首轮 `aecad3e` / CI `44791289048`：Windows Node 20/22 失败、Linux 通过。备份根短名与子项长名混用，修正提供程序解析后的根路径并增加实际 8.3 成功/回滚回归。
- 次轮 `d324019` / CI `44796259254`：短路径回归均通过，Windows 更新器 55/1，Linux 全量通过。唯一失败是 ACL 夹具模块加载；改用 .NET Framework ACL API，并加入拒绝生效和原 DACL 恢复读回断言。
- 两个失败 head 均未直接合并或发布；等待最终 head 全绿后才合并。细节见 [AUTONOMOUS_CHANGELOG.md](AUTONOMOUS_CHANGELOG.md)。

## 已核验基线

| 版本 | Tag 提交 | API publishedAt（UTC） | 状态 |
| --- | --- | --- | --- |
| [v0.9.1](https://github.com/yuchen0x1/apkstart/releases/tag/v0.9.1) | `accb6ca` | 2026-11-20T17:48:33Z | 正式，四类程序包、更新 JSON、签名及 SHA256SUMS 共 7 项已上传 |
| [v0.9.0](https://github.com/yuchen0x1/apkstart/releases/tag/v0.9.0) | `f7e7cdf` | 2026-11-20T16:57:53Z | 正式；本轮未再次核算全部二进制摘要 |
| [v0.8.0](https://github.com/yuchen0x1/apkstart/releases/tag/v0.8.0) | `a3e3e4a` | 2026-11-19T17:33:54Z | 巡检初始正式版；资产清单已读取 |

CHANGELOG 使用本地发布日期，以上 publishedAt 保留 API UTC 原值，二者跨日不表示版本日期被回退。既有版本不是本轮创建，不能认领为本轮交付。

## 不可省略的发布门禁

- 版本、锁文件和更新日志一致；Tag 必须对应 main 中的精确提交。
- Windows Node 20/22、Linux Node 22 验证及全部构建成功。
- 不覆盖用户改动，不强推、不改保护规则、不关闭失败测试。
- 发布环境只在构建完成后读取签名私钥，先创建草稿并核对全部资产，再公开。
- 发布后验证签名、公钥匹配、SHA-256、文件名/版本和四类资产；失败则如实记录，不能只创建空 Release。
