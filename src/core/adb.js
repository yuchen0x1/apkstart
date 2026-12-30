'use strict';
/**
 * adb 客户端封装
 * 只做 apkstart 需要的那部分：安装 / 启动 / 停止 / 卸载 / 文件同步 / 截图
 */
const { execFile, spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const instanceAdb = require('./instance-adb');

// 常见安装位置。Windows 那几条是模拟器/手机助手自带的 adb；非 Windows 用
// Android Studio 与发行版包管理器的位置（upstream #24：以前这张表全是 .exe，
// 在 Linux 上永远落空，只能靠用户手动填路径）。
const COMMON_ADB_PATHS = process.platform === 'win32'
  ? [
    path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk', 'platform-tools', 'adb.exe'),
    'C:\\Android\\platform-tools\\adb.exe',
    'C:\\adb\\adb.exe',
    'C:\\LDPlayer\\LDPlayer9\\adb.exe',
    'C:\\Program Files\\Netease\\MuMuPlayer-12.0\\shell\\adb.exe',
    'C:\\Program Files\\BlueStacks_nxt\\HD-Adb.exe',
  ]
  : [
    path.join(os.homedir(), 'Android', 'Sdk', 'platform-tools', 'adb'),
    path.join(os.homedir(), 'Library', 'Android', 'sdk', 'platform-tools', 'adb'), // macOS 的 Android Studio
    '/usr/local/bin/adb',
    '/usr/bin/adb',
    '/opt/android-sdk/platform-tools/adb',
    '/opt/android/platform-tools/adb',
  ];

/**
 * 把 pm install 的原始失败原因翻译成用户能看懂的中文。
 * 保留原始错误码在末尾，便于搜索排查。
 */
function friendlyInstallError(raw) {
  const code = /INSTALL_[A-Z_]+/.exec(raw);
  const tag = code ? code[0] : '';
  const table = {
    INSTALL_FAILED_NO_MATCHING_ABIS:
      '安装失败：这个应用只提供 ARM 原生库（多数国产应用如此），'
      + '当前系统镜像没有 ARM 转译层。ApkStart 会自动切换到内置新版翻译层的兼容镜像并重试。',
    INSTALL_FAILED_OLDER_SDK:
      '安装失败：应用要求的 Android 版本高于当前运行时（需更高系统镜像）。',
    INSTALL_PARSE_FAILED_NO_CERTIFICATES:
      '安装失败：APK 没有有效签名，无法安装。',
    INSTALL_PARSE_FAILED_INCONSISTENT_CERTIFICATES:
      '安装失败：与已安装版本签名不一致，请先卸载旧版再装。',
    INSTALL_FAILED_VERSION_DOWNGRADE:
      '安装失败：设备上已安装更高版本，不能降级覆盖。',
    INSTALL_FAILED_INSUFFICIENT_STORAGE:
      '安装失败：运行时磁盘空间不足，请清理后重试。',
    INSTALL_FAILED_INVALID_APK:
      '安装失败：APK 文件损坏或不完整（可能下载未完成），请重新获取。',
    INSTALL_FAILED_INVALID_URI: '安装失败：APK 路径含特殊字符，请把文件移到纯英文路径后重试。',
    INSTALL_FAILED_ALREADY_EXISTS: '安装失败：已存在同名应用且签名不同，请先卸载。',
    INSTALL_FAILED_UPDATE_INCOMPATIBLE: '安装失败：与已安装版本签名不一致，请先卸载旧版。',
    INSTALL_FAILED_DEPRECATED_SDK_VERSION:
      '安装失败：这是面向很老 Android 版本的应用（targetSdk 过低），Android 14 默认禁止安装。'
      + 'ApkStart 会自动用官方绕过参数重试。',
    INSTALL_FAILED_TEST_ONLY: '安装失败：这是仅供测试的应用包，已自动加上测试包参数重试。',
    INSTALL_FAILED_MISSING_SHARED_LIBRARY: '安装失败：应用依赖的设备特性（如特定厂商库）在当前运行时不存在。',
    INSTALL_FAILED_USER_RESTRICTION: '安装失败：系统限制了安装，请重启运行时后重试。',
    INSTALL_FAILED_CONFLICTING_PROVIDER: '安装失败：与已有应用的 ContentProvider 冲突，请卸载冲突应用。',
    INSTALL_FAILED_INTERNAL_ERROR: '安装失败：系统内部错误（常见于存储空间不足或开机未完成），请重启运行时后重试。',
  };
  const msg = table[tag];
  return msg ? `${msg}（${tag}）` : `安装失败：${raw}`;
}

/** 把启动后的崩溃日志翻译成能看懂的原因 */
function friendlyLaunchError(raw, pkg) {
  const t = String(raw || '');
  // 「No implementation found for ...」是 JNI 找不到同名原生实现（典型是加固壳
  // 自己的 MyJni/JNI_OnLoad 或应用私有 .so 未加载），不是 dlopen 找不到库文件。
  // 旧实现把它并入 UnsatisfiedLinkError 分支，提示「缺少设备原生库、会自动切
  // 兼容镜像」，让用户白等一次并不存在的镜像切换（上游 #202）。
  if (/No implementation found for/i.test(t)) {
    return `${pkg || '应用'} 启动后崩溃：应用自身的原生方法没有实现（JNI No implementation found），`
      + '常见于加固壳 / 签名校验或原生库与当前模拟器 ABI 不兼容。这不是缺少设备原生库，'
      + '也与 ARM 翻译层是否启用无关；可查看崩溃日志或尝试其他版本的应用包。';
  }
  if (/DoBadTrampoline|libndk_translation|houdini|SIGABRT.*arm/i.test(t)) {
    return `${pkg || '应用'} 启动后崩溃：ARM 翻译层与该应用的信号处理不兼容；`
      + '需切换到带 ARM 翻译层的兼容镜像后重试（不会自动清空数据）。';
  }
  if (/UnsatisfiedLinkError|dlopen failed|couldn't find "lib|\.so.*not found/i.test(t)) {
    return `${pkg || '应用'} 启动后崩溃：缺少可加载的设备原生库（应用可能只提供 ARM 版本）。`
      + '是否切换到带 ARM 翻译层的兼容镜像需结合客机 ABI 判断。';
  }
  if (/ClassNotFoundException|NoClassDefFoundError|AndroidRuntime/i.test(t)) {
    return `${pkg || '应用'} 启动即崩溃（应用内部异常，可能与模拟器环境或缺少 Google 服务有关）。`;
  }
  if (/java\.lang\.SecurityException|Permission Denial/i.test(t)) {
    return `${pkg || '应用'} 启动失败：系统拒绝了启动请求（权限或签名问题）。`;
  }
  return `${pkg || '应用'} 未能启动${t ? `：${t.slice(0, 240)}` : '（进程未存活）'}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 已解析过的启动入口（adbPath|pkg → activity），10 分钟有效 */
const LAUNCHER_CACHE = new Map();

/**
 * Windows 版 adb 对非 ASCII 路径处理不稳定（中文用户名/中文下载目录很常见）。
 * 安装前把 APK 复制到纯 ASCII 的临时目录，装完即删。
 */
function stageApk(apkPath) {
  const p = String(apkPath || '');
  if (/^[\x20-\x7e]*$/.test(p) && p.length < 200) return { path: p, staged: false };
  const dir = path.join(os.tmpdir(), 'apkstart-install');
  fs.mkdirSync(dir, { recursive: true });
  const name = `${crypto.createHash('sha1').update(p).digest('hex').slice(0, 12)}.apk`;
  const target = path.join(dir, name);
  fs.copyFileSync(p, target);
  return { path: target, staged: true };
}

function unstage(staged) {
  if (!staged) return;
  try { fs.rmSync(staged, { force: true }); } catch (_) { /* ignore */ }
}

/**
 * 把「Activity」拼成 am start -n 需要的完整组件。
 * 两种形式都要支持：
 *   - 纯类名（老版本 apps.json 存的是这种）：`MainActivity` / `.MainActivity` → `<pkg>/<activity>`
 *   - 完整组件（`cmd package resolve-activity` 的输出）：`com.a.b/.Main` → 原样使用
 * 旧实现无条件拼 `${pkg}/${activity}`，遇到完整组件就变成 `pkg/pkg/class`，
 * am start 直接取消（result code=-92），表现是「点图标只看到安卓桌面」。
 */
function componentArg(pkg, activity) {
  const a = String(activity || '').trim();
  if (!a) return '';
  if (a.includes('/')) return a;
  return `${pkg}/${a}`;
}

/** 从 `cmd package resolve-activity --brief` 的输出里取出属于 pkg 的组件（容忍尾部空行/priority 行） */
function parseResolvedActivity(pkg, out) {
  const lines = String(out || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const m = /^([\w.]+)\/([.\w$]+)$/.exec(lines[i]);
    if (m && m[1] === pkg) return `${m[1]}/${m[2]}`;
  }
  return '';
}

/**
 * 设备端 shell 的单引号转义。`adb shell` 之后的整串由**安卓端** sh 解析，
 * 包名 / 路径这类外部输入直接拼进去，`a; rm -rf /data` 这种构造就是命令注入
 * （execFile 只保证本机侧不经 shell，管不到设备端）。包名在 apk.js 已做白名单，
 * 这里是纵深防御，同时保护 apps.json 里的历史数据。
 */
function shellQuote(s) {
  return `'${String(s).replace(/'/g, `'\\''`)}'`;
}

/**
 * adb install 的超时上限本来固定 240s，但 2GB+ 的安装包在慢盘上
 * 「push + 安装 + dexopt」很容易超过 4 分钟：一旦超时就会被当成安装失败，
 * 用户看到的就是「大包装了没反应/失败」。这里按包体放大，上限 20 分钟。
 */
function installTimeoutMs(bytes) {
  const mb = Math.max(1, Number(bytes || 0) / 1048576);
  return Math.min(1200000, Math.max(240000, Math.round(60000 + mb * 120)));
}

/**
 * `adb devices` 的 state 列能区分 authorized / unauthorized / offline，
 * 而 get-state 不行（authorized 与 unauthorized 都返回 'device'）。
 * 开机探测靠这个方法识别「授权对话框卡住」，快速自愈而不是干等超时。
 */
function parseDeviceState(text, serial) {
  const lines = String(text || '').split(/\r?\n/).slice(1);
  for (const line of lines) {
    const m = /^(\S+)\s+(unauthorized|offline|recovery|sideload|no\s+permissions|device)\b/i.exec(line.trim());
    if (!m) continue;
    if (serial && m[1] !== serial) continue;
    const st = m[2].toLowerCase().replace(/\s+/g, '');
    if (st === 'device') return 'device';
    if (st === 'unauthorized' || st === 'nopermissions') return 'unauthorized';
    return st; // offline / recovery / sideload
  }
  return 'no-device';
}

/** 从「允许 USB 调试」对话框未确认导致的 shell 报错里识别出 unauthorized */
function isUnauthorizedError(raw) {
  return /\bunauthorized\b|no permissions|confirm.*(allow|debug)/i.test(String(raw || ''));
}

/** 开机早期「设备还没上线 / 还没就绪」是正常状态，不是 ADB 传输故障。 */
function isTransientBootStateError(raw) {
  return /device\s+(?:'[^'\n]*'\s+)?(?:offline\b|not found\b)|no devices\/emulators found/i.test(String(raw || ''));
}

/** 从 `pm path <pkg>` 的输出里取出每个 APK（含 split 分片）的真实路径 */
function parsePmPaths(text) {
  return String(text || '').split(/\r?\n/).map((l) => l.trim())
    .filter((l) => /^package:/.test(l)).map((l) => l.slice(8).trim()).filter(Boolean);
}

class AdbError extends Error {
  constructor(message, stderr, code) {
    super(message);
    this.stderr = stderr;
    this.code = code;
  }
}

/**
 * 解析 `find -exec stat -c '%Y|%s|%n'` 的输出。
 * 返回 null 表示输出不像 stat 结果（设备不支持）。
 */
function parseStatList(text) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const rows = [];
  for (const l of lines) {
    const m = /^(\d{9,})\|(\d+)\|(.+)$/.exec(l);
    if (!m) continue;
    const rel = m[3].replace(/^\.\//, '');
    if (!rel || rel.endsWith('/')) continue;
    rows.push({ rel, size: Number(m[2]), mtime: Number(m[1]) * 1000 });
  }
  // 有输出但一行都解析不出来 → 说明不是 stat 格式
  if (!rows.length) return null;
  return rows;
}

class AdbClient {
  constructor({ adbPath, serial }) {
    this._adbRoute = instanceAdb.route(); // Child construction before initialize must fail closed.
    this.adbPath = instanceAdb.executable(adbPath || 'adb', this._adbRoute);
    this.serial = serial || '';
    this._input = null;        // 常驻 `adb shell` 进程
    this._inputSeq = 0;
    this._waiters = new Map(); // id -> { resolve, reject, timer, token }
  }

  static resolveAdb(explicit, appRoot) {
    const route = instanceAdb.route();
    if (route.isChild) return route.adbPath;
    const adbName = process.platform === 'win32' ? 'adb.exe' : 'adb';
    const candidates = [
      explicit,
      appRoot && path.join(appRoot, 'tools', 'platform-tools', adbName),
      ...COMMON_ADB_PATHS,
    ].filter(Boolean);
    for (const c of candidates) {
      try { if (fs.existsSync(c)) return c; } catch (_) { /* ignore */ }
    }
    return 'adb'; // 交给 PATH
  }

  _args(args, withSerial = true) {
    const a = [];
    if (withSerial && this.serial) a.push('-s', this.serial);
    return instanceAdb.clientArgs(a.concat(args), this._adbRoute);
  }

  _adbEnv() {
    return instanceAdb.environment(this._adbRoute);
  }

  exec(args, { timeout = 30000, withSerial = true, binary = false } = {}) {
    return new Promise((resolve, reject) => {
      const finalArgs = this._args(args, withSerial);
      execFile(instanceAdb.executable(this.adbPath, this._adbRoute), finalArgs, {
        timeout,
        maxBuffer: 64 * 1024 * 1024,
        encoding: binary ? 'buffer' : 'utf8',
        windowsHide: true,
        // 构造时固定路由；child 始终使用自己已确认存活的 foreground server，
        // 不读取可漂移的路由变量，也不回退父实例 5044 / 系统 5037。
        env: this._adbEnv(),
      }, (err, stdout, stderr) => {
        if (err) {
          // adb install 的失败原因写在 stdout 且退出码非 0；
          // 旧版只看 stderr，导致用户永远只看到一句空泛的「失败」。
          const text = [stdout, stderr, err.message].filter(Boolean).join('\n').trim();
          const e = new AdbError(`adb ${finalArgs.join(' ')} 失败: ${text}`, stderr, err.code);
          e.stdout = stdout;
          e.raw = text;
          return reject(e);
        }
        resolve({ stdout, stderr });
      });
    });
  }

  async shell(cmd, opts = {}) {
    const { stdout } = await this.exec(['shell', cmd], opts);
    return typeof stdout === 'string' ? stdout.trim() : stdout;
  }

  /**
   * 常驻输入通道。
   * 滚轮/返回是高频输入：每格滚轮都 execFile 一个 adb 会起一堆进程，
   * 桌面会明显发顿。这里复用一条 `adb shell`，每行一条命令，并在末尾
   * echo 一个结束标记 —— 既知道命令何时真正跑完，也天然形成背压，
   * 不会让滑动命令在 shell 里排成一长队。
   */
  _inputSession() {
    instanceAdb.assertReady(this._adbRoute); // Also fence an already-open input session after daemon exit.
    const old = this._input;
    if (old && old.exitCode === null && !old.killed && old.stdin && old.stdin.writable) return old;
    if (old) this.disposeInput();

    const p = spawn(instanceAdb.executable(this.adbPath, this._adbRoute), this._args(['shell'], true), {
      stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env: this._adbEnv(),
    });
    this._input = p;
    let buf = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (chunk) => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        for (const [id, w] of this._waiters) {
          // 必须整行等于标记：某些 shell 会把整条命令行回显出来，
          // 用 contains 会把「刚写进去」误判成「已执行完」，滑动就会堆积。
          if (line === w.token) {
            this._waiters.delete(id);
            clearTimeout(w.timer);
            w.resolve(true);
            break;
          }
        }
      }
    });
    p.stderr.on('data', () => { /* 忽略：设备离线等信息由调用方兜底 */ });
    p.stdin.on('error', () => { /* 断开时由 exit 统一清理 */ });
    p.on('error', () => { this._failWaiters(new Error('adb shell 启动失败')); });
    p.on('exit', () => {
      if (this._input === p) this._input = null;
      this._failWaiters(new Error('adb shell 已退出'));
    });
    return p;
  }

  _failWaiters(err) {
    for (const [, w] of this._waiters) {
      clearTimeout(w.timer);
      w.reject(err);
    }
    this._waiters.clear();
  }

  /** 执行一条白名单内的 input 命令；失败会回收会话，调用方可回退到一次性 adb */
  /**
   * 回到安卓桌面，并直接打开「所有应用」抽屉。
   *
   * Play 镜像自带的是 Pixel 桌面：已安装的应用不在首页，要**从底部上滑**才出来，
   * 首页只放 Google 自带的那几个。用户按 Home 回去看到一片陌生图标，第一反应就是
   * 「我装的应用呢」。这里把两步合成一步：HOME → 上滑 → 抽屉，落地即是全部应用。
   */
  async androidHome({ timeout = 12000 } = {}) {
    const size = await this.shell('wm size', { timeout: 8000 }).catch(() => '');
    // 输出可能有 Override / Physical 两行，取实际生效的那一行
    const all = [...String(size).matchAll(/(\d+)\s*x\s*(\d+)/g)].map((m) => ({ w: Number(m[1]), h: Number(m[2]) }));
    const box = all.length ? all[all.length - 1] : { w: 720, h: 1280 };
    await this.shell('input keyevent KEYCODE_HOME', { timeout });
    await new Promise((r) => setTimeout(r, 400));
    const x = Math.round(box.w / 2);
    // 从下往上滑（Pixel 桌面：上滑 = 打开应用抽屉）
    await this.shell(`input swipe ${x} ${Math.round(box.h * 0.82)} ${x} ${Math.round(box.h * 0.2)} 220`, { timeout });
    return { ok: true, size: box };
  }

  async input(cmd, { timeout = 4000 } = {}) {
    const { isInputCommand } = require('./pointer');
    if (!isInputCommand(cmd)) throw new Error('非法的输入命令');
    const p = this._inputSession();
    const id = ++this._inputSeq;
    const token = `__APKSTART_${id}__`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._waiters.delete(id);
        this.disposeInput();
        reject(new Error('input 命令超时'));
      }, timeout);
      this._waiters.set(id, { resolve, reject, timer, token });
      try {
        p.stdin.write(`${cmd}; echo ${token}\n`);
      } catch (e) {
        this._waiters.delete(id);
        clearTimeout(timer);
        reject(e);
      }
    });
  }

  disposeInput() {
    const p = this._input;
    this._input = null;
    for (const [, w] of this._waiters) {
      clearTimeout(w.timer);
      w.reject(new Error('输入通道已关闭'));
    }
    this._waiters.clear();
    if (p) {
      try { p.stdin.end(); } catch (_) { /* ignore */ }
      try { p.kill(); } catch (_) { /* ignore */ }
    }
  }

  async version() {
    const { stdout } = await this.exec(['version'], { withSerial: false });
    const m = /version\s+([\d.]+)/i.exec(stdout);
    return m ? m[1] : stdout.trim();
  }

  async connect() {
    if (!this.serial.includes(':')) return true;
    try {
      await this.exec(['connect', this.serial], { withSerial: false, timeout: 15000 });
    } catch (_) { /* 可能已连接 */ }
    return this.isOnline();
  }

  async isOnline() {
    try {
      const { stdout } = await this.exec(['devices'], { withSerial: false, timeout: 8000 });
      if (this.serial) return parseDeviceState(stdout, this.serial) === 'device';
      // Without a serial ADB can select a target only when exactly one exists.
      const rows = String(stdout).split(/\r?\n/).slice(1)
        .map((line) => line.trim()).filter((line) => line && !line.startsWith('*'));
      return rows.length === 1 && parseDeviceState(stdout, '') === 'device';
    } catch (_) {
      return false;
    }
  }

  /**
   * 本 serial 的设备状态：device / unauthorized / offline / no-device。
   * isOnline() 用的 get-state 无法区分 authorized 与 unauthorized（两者都是 'device'），
   * 开机探测靠这个方法来识别「授权对话框卡住」并快速自愈（上游 b7c4f06）。
   */
  async deviceState() {
    try {
      const { stdout } = await this.exec(['devices'], { withSerial: false, timeout: 8000 });
      return parseDeviceState(stdout, this.serial);
    } catch (_) {
      return 'no-device';
    }
  }

  async devices() {
    const { stdout } = await this.exec(['devices', '-l'], { withSerial: false });
    return stdout.split('\n').slice(1)
      .map((l) => l.trim())
      .filter((l) => l && l.includes('device') && !l.startsWith('*'))
      .map((l) => {
        const parts = l.split(/\s+/);
        return { serial: parts[0], state: parts[1], model: (l.match(/model:(\S+)/) || [])[1] || '' };
      })
      .filter((d) => d.state === 'device');
  }

  /**
   * 安装单个 APK，带自动降级：
   *  - 默认去掉 -g（自动授予全部权限在部分镜像上会让 PermissionController 崩掉）；
   *  - 带 --bypass-low-target-sdk-block，解决 Android 14 拒绝安装老 targetSdk 应用；
   *  - adb 版本不认该参数 / 中文路径 / 传输错误时自动换写法重试；
   *  - NO_MATCHING_ABIS 抛带 code 的错误，交给上层自动切换兼容镜像。
   */
  async install(apkPath) {
    if (!fs.existsSync(apkPath)) throw new Error(`APK 不存在: ${apkPath}`);
    const staged = stageApk(apkPath);
    const file = staged.path;
    const variants = [
      // -g 自动授予运行时权限，省掉应用里的授权弹窗；部分镜像不支持则自动降级去掉
      // -d 允许版本降级：旧 AVD / 残留更高 versionCode 时覆盖安装会报
      // INSTALL_FAILED_VERSION_DOWNGRADE，用户却找不到可卸载的条目（#166）。
      ['install', '-r', '-t', '-d', '-g', '--bypass-low-target-sdk-block', file],
      ['install', '-r', '-t', '-d', '--bypass-low-target-sdk-block', file],
      ['install', '-r', '-t', '-d', file],
      ['install', '-r', '-d', file],
      ['install', '-r', file],
    ];
    let last = '';
    let timeout = 240000;
    try { timeout = installTimeoutMs(fs.statSync(file).size); } catch (_) { /* 取不到大小就用默认值 */ }
    try {
      for (const args of variants) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const { stdout } = await this.exec(args, { timeout });
          if (/Failure|Error/i.test(stdout) && !/Success/i.test(stdout)) {
            throw new Error(String(stdout).trim());
          }
          return stdout.trim();
        } catch (e) {
          const raw = String(e.raw || e.stdout || e.message || '');
          last = raw;
          const tag = (/INSTALL_[A-Z_]+/.exec(raw) || [])[0] || '';

          if (tag === 'INSTALL_FAILED_NO_MATCHING_ABIS') {
            const err = new Error(friendlyInstallError(raw));
            err.code = 'NO_MATCHING_ABIS';
            err.raw = raw;
            throw err;
          }
          // 老 adb 不认新参数 / 测试包标记 → 换一种写法
          if (/Unknown option|unrecognized option|Unknown command/i.test(raw)) continue;
          if (tag === 'INSTALL_FAILED_TEST_ONLY' || tag === 'INSTALL_FAILED_DEPRECATED_SDK_VERSION') continue;
          // 传输类错误（设备掉线、adb server 重启）重试一次
          if (/device (not found|offline)|closed|protocol fault|no devices/i.test(raw)) {
            // eslint-disable-next-line no-await-in-loop
            await sleep(1500);
            continue;
          }
          if (tag) {
            const err = new Error(friendlyInstallError(raw));
            err.code = tag;
            err.raw = raw;
            throw err;
          }
          // 没拿到明确错误码：最后一种写法再试
        }
      }
      const err = new Error(friendlyInstallError(last || '安装失败，未获得明确原因'));
      err.code = (/INSTALL_[A-Z_]+/.exec(last) || [])[0] || 'INSTALL_UNKNOWN';
      err.raw = last;
      throw err;
    } finally {
      unstage(staged.staged ? file : null);
    }
  }

  /** 拆分 APK（.apks / .xapk 解出来的多个分片）走 install-multiple */
  async installMultiple(apkPaths) {
    if (!apkPaths || !apkPaths.length) throw new Error('没有可安装的分片 APK');
    const staged = apkPaths.map((p) => stageApk(p));
    const files = staged.map((s) => s.path);
    const totalBytes = staged.reduce((n, s) => n + (fs.existsSync(s.path) ? fs.statSync(s.path).size : 0), 0);
    const timeout = installTimeoutMs(totalBytes);
    try {
      for (const extra of [['-r', '-t', '-d', '--bypass-low-target-sdk-block'], ['-r', '-t', '-d'], ['-r', '-t']]) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const { stdout } = await this.exec(['install-multiple', ...extra, ...files], { timeout });
          if (/Failure|Error/i.test(stdout) && !/Success/i.test(stdout)) throw new Error(stdout);
          return stdout.trim();
        } catch (e) {
          const raw = String(e.raw || e.stdout || e.message || '');
          if (/Unknown option|unrecognized option/i.test(raw)) continue;
          if (/INSTALL_FAILED_NO_MATCHING_ABIS/.test(raw)) {
            const err = new Error(friendlyInstallError(raw));
            err.code = 'NO_MATCHING_ABIS';
            throw err;
          }
          throw new Error(friendlyInstallError(raw));
        }
      }
      throw new Error('拆分 APK 安装失败');
    } finally {
      staged.forEach((s) => unstage(s.staged ? s.path : null));
    }
  }

  async uninstall(pkg) {
    try {
      await this.exec(['uninstall', pkg], { timeout: 60000 });
    } catch (e) {
      // 部分设备需要指定 user
      await this.exec(['shell', 'pm', 'uninstall', '--user', '0', pkg], { timeout: 60000 });
    }
  }

  async isInstalled(pkg) {
    const out = await this.shell(`pm path ${shellQuote(pkg)}`).catch(() => '');
    const paths = parsePmPaths(out);
    if (!paths.length) return false;
    // 不能只信 PackageManager：快照/数据不一致时 pm 会「假已装」（上游 b7c4f06），
    // 分片 APK 只要丢了一片，启动必失败。合并成一条 shell 逐片核对文件真实存在，
    // 省掉多次 adb 往返。
    const checks = paths.map((p) => `[ -s ${shellQuote(p)} ]`).join(' && ');
    const probe = await this.shell(`${checks} && echo __APKSTART_PRESENT__`, { timeout: 10000 }).catch(() => '');
    return /__APKSTART_PRESENT__/.test(String(probe));
  }

  async listPackages() {
    const out = await this.shell('pm list packages -3');
    return out.split('\n').map((l) => l.replace('package:', '').trim()).filter(Boolean);
  }

  /**
   * 保证 guest 里有一套能打中文的输入法（上游 0.5.0）。
   *
   * 系统镜像（Google Play/APIs 版）只带英文键盘，Gboard 的中文语言包要联网下载、
   * 在模拟器里极不可靠。所以随包带一个 AOSP 谷歌拼音输入法
   * （assets/PinyinIME.apk，含 x86_64 原生库），开机后静默装好并启用。
   *
   * 幂等：已安装就跳过；用户手动换掉默认输入法后不强行改回去（每次开机都执行
   * ime enable + 默认输入法写入 —— 从旧快照恢复时 enabled 标记可能丢失）。
   *
   * @param {string} apkPath PinyinIME.apk 的绝对路径
   * @param {object} [o] { setDefault } 是否设为默认输入法（默认 true）
   * @returns {Promise<{ok:boolean, installed?:boolean, ime?:string, reason?:string}>}
   */
  async ensureChineseIme(apkPath, { setDefault = true } = {}) {
    const IME_PKG = 'com.android.inputmethod.pinyin';
    const IME_ID = `${IME_PKG}/.PinyinIME`;
    // 组件名写死但校验存在：ime list -s 只列**已启用**的输入法，用它判断
    // 「装没装」会在刚安装完时误判为「服务未注册」，于是永远走不到 ime enable。
    // 正确做法是用包是否已安装来判断，再用 ime list -s 交叉确认生效。
    const pkgInstalled = async () => {
      const out = await this.shell(`pm list packages ${IME_PKG}`, { timeout: 10000 }).catch(() => '');
      return String(out).indexOf(`package:${IME_PKG}`) >= 0;
    };
    const findEnabledIme = async () => {
      const out = await this.shell('ime list -s', { timeout: 10000 }).catch(() => '');
      return String(out).split('\n').map((s) => s.trim()).find((s) => s.indexOf(IME_PKG) === 0) || '';
    };
    try {
      let installed = await pkgInstalled();
      let justInstalled = false;
      if (!installed) {
        if (!apkPath || !fs.existsSync(apkPath)) {
          return { ok: false, reason: '输入法 APK 缺失' };
        }
        await this.install(apkPath);
        justInstalled = true;
        // 装完等包管理器扫到这个包
        for (let i = 0; i < 6; i += 1) {
          // eslint-disable-next-line no-await-in-loop
          installed = await pkgInstalled();
          if (installed) break;
          // eslint-disable-next-line no-await-in-loop
          await sleep(800);
        }
      }
      if (!installed) return { ok: false, justInstalled, reason: '输入法包未注册' };
      // 启用 + 设为默认（secure settings 可写，不需要 root）
      const cmds = [`ime enable ${IME_ID}`];
      if (setDefault) cmds.push(`settings put secure default_input_method ${IME_ID}`);
      await this.shell(cmds.join(' ; '), { timeout: 12000 }).catch(() => '');
      const ime = await findEnabledIme();
      return { ok: !!ime, installed: justInstalled, ime: ime || IME_ID };
    } catch (e) {
      return { ok: false, reason: e.message };
    }
  }

  /** 从系统解析真正的启动 Activity（清单里解析不出来时的兜底） */
  /** 应用升级后入口可能变，解析前先把这个包从缓存里摘掉 */
  clearLauncherCache(pkg) {
    if (!pkg) { LAUNCHER_CACHE.clear(); return; }
    LAUNCHER_CACHE.delete(`${this.adbPath}|${pkg}`);
  }

  async resolveLauncher(pkg) {
    // 解析入口 Activity 要一次 adb 往返（~200-400ms），而它在一个启动会话里不会变。
    // 缓存起来，第二次点同一个应用直接跳过；10 分钟后自然失效，重装应用也不会用错入口。
    const key = `${this.adbPath}|${pkg}`;
    const hit = LAUNCHER_CACHE.get(key);
    if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.value;
    try {
      const out = await this.shell(
        `cmd package resolve-activity --brief ${shellQuote(pkg)}`, { timeout: 10000 },
      );
      const comp = parseResolvedActivity(pkg, out);
      if (comp) {
        LAUNCHER_CACHE.set(key, { value: comp, at: Date.now() });
        return comp;
      }
    } catch (_) { /* 落到 monkey */ }
    return null;
  }

  /** 应用是否真的活着：am start 返回成功 ≠ 进程没崩 */
  async waitAppAlive(pkg, timeoutMs = 12000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      // eslint-disable-next-line no-await-in-loop
      const pid = await this.shell(`pidof ${shellQuote(pkg)}`, { timeout: 6000 }).catch(() => '');
      if (String(pid).trim()) return { ok: true };
      // eslint-disable-next-line no-await-in-loop
      await sleep(1000);
    }
    let crash = '';
    try {
      crash = await this.shell(
        `logcat -d -t 250 -v brief AndroidRuntime:E DEBUG:E libc:E 2>/dev/null | `
        + `grep -i -E '${shellQuote(pkg)}|FATAL|ndk_translation|SIGABRT|SIGSEGV|UnsatisfiedLink' | tail -n 30`,
        { timeout: 12000 },
      );
    } catch (_) { /* ignore */ }
    const text = String(crash || '').trim();
    // 没有崩溃日志时不能断言失败：部分大型应用首次启动要 20-40 秒
    return { ok: false, crash: text, uncertain: !text };
  }

  /**
   * 启动应用，带三级降级：
   *   freeform 独立窗口 → 普通全屏 → monkey 兜底；
   * 每次都验证进程是否存活，崩溃时抓 logcat 并抛带 code 的错误供上层自动切镜像。
   */
  async startApp(pkg, activity, { freeform = true, bounds = null, forceStop = false } = {}) {
    if (forceStop) await this.forceStop(pkg);
    // 必须用系统解析出来的 LAUNCHER 入口，不能只用 APK 里解析到的主 Activity：
    // 很多应用（红果短剧等）的启动页才做真正的初始化，直接进主 Activity 会
    // 抛 "had you called RpcService.init"，表现为点开闪一下就没了。
    const resolved = (await this.resolveLauncher(pkg).catch(() => '')) || activity;
    // resolved 可能是完整组件（pkg/class），也可能只是类名（老 apps.json）；
    // 这里统一成 am start -n 要的完整组件，避免 pkg/pkg/class 被系统取消。
    const comp = componentArg(pkg, resolved);
    const intent = comp
      ? ['-n', shellQuote(comp)]
      : ['-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER', '-p', shellQuote(pkg)];
    const modes = freeform
      ? [['--windowingMode', '5'], []]
      : [[]];
    let lastError = '';

    for (const mode of modes) {
      const parts = ['am', 'start', ...mode, '--activity-clear-top', ...intent];
      let out = '';
      try {
        // eslint-disable-next-line no-await-in-loop
        out = await this.shell(parts.join(' '), { timeout: 20000 });
      } catch (e) {
        lastError = String(e.message || e);
        continue;
      }
      if (/Error|Exception/i.test(out)) { lastError = out; continue; }

      if (bounds) this.resizeTaskOfPackage(pkg, bounds).catch(() => {});
      // eslint-disable-next-line no-await-in-loop
      const alive = await this.waitAppAlive(pkg, 6000);
      if (alive.ok) return out;
      if (alive.uncertain) return `${out}\n（应用仍在加载中）`;
      lastError = alive.crash || lastError;
      // 崩溃日志明确指向 ARM 翻译层时不再重试，直接交给上层切换兼容镜像
      if (/DoBadTrampoline|libndk_translation|UnsatisfiedLinkError|dlopen failed/i.test(alive.crash || '')) {
        const err = new Error(friendlyLaunchError(alive.crash, pkg));
        err.code = 'APP_CRASHED';
        err.crash = alive.crash;
        throw err;
      }
    }

    // monkey 兜底：部分镜像的 am start -a/-c/-p 解析不到 launcher
    try {
      const out = await this.shell(
        `monkey -p ${shellQuote(pkg)} -c android.intent.category.LAUNCHER 1`, { timeout: 20000 },
      );
      const alive = await this.waitAppAlive(pkg, 12000);
      if (alive.ok || alive.uncertain) return out;
      lastError = alive.crash || lastError;
    } catch (e) {
      // 有明确崩溃信息时优先用它，否则保留原始启动错误
      if (!lastError) lastError = String(e.message || e);
    }

    if (!lastError) return 'started';
    const err = new Error(friendlyLaunchError(lastError, pkg));
    err.code = 'APP_CRASHED';
    err.crash = lastError;
    throw err;
  }

  async forceStop(pkg) {
    try { await this.shell(`am force-stop ${shellQuote(pkg)}`); } catch (_) { /* ignore */ }
  }

  async runningPackages() {
    try {
      const out = await this.shell('dumpsys activity activities | grep -E "mResumedActivity|ResumedActivity"');
      const pkgs = [...out.matchAll(/([a-zA-Z][\w.]+\/[.\w$]+)/g)].map((m) => m[1].split('/')[0]);
      return [...new Set(pkgs)];
    } catch (_) {
      return [];
    }
  }

  async taskIdOfPackage(pkg) {
    try {
      const out = await this.shell('dumpsys activity recents');
      const blocks = out.split('Recent #');
      for (const b of blocks) {
        if (!b.includes(pkg)) continue;
        const m = /taskId=(\d+)/.exec(b) || /^\d+/.exec(b);
        if (m) return Number(m[1] || m[0]);
      }
    } catch (_) { /* ignore */ }
    return null;
  }

  async resizeTaskOfPackage(pkg, bounds) {
    const id = await this.taskIdOfPackage(pkg);
    if (!id) return false;
    await this.shell(`am task resize ${id} ${bounds.left} ${bounds.top} ${bounds.right} ${bounds.bottom}`);
    return true;
  }

  /** 开启 freeform（独立窗口）支持，失败不影响主流程 */
  async ensureFreeform() {
    // 合成为一次 adb shell：4 次独立 execFile 在 Windows 上要 600ms+，
    // 而这段正好在「点开应用」的等待里。
    const out = await this.shell(
      'settings put global enable_freeform_support 1 ; '
      + 'settings put global force_resizable_activities 1 ; '
      + 'settings put global development_settings_enabled 1 ; '
      + 'settings get global enable_freeform_support',
      { timeout: 12000 },
    ).catch(() => '0');
    return String(out).trim().split(/\r?\n/).pop().trim() === '1';
  }

  async wmSize() {
    const out = await this.shell('wm size');
    const m = /(\d+)x(\d+)/.exec(out.split('\n').pop() || out);
    return m ? { width: Number(m[1]), height: Number(m[2]) } : null;
  }

  /** 物理分辨率（忽略 wm size 的 Override）—— 它才是模拟器 LCD 的真实尺寸 */
  async physicalSize() {
    const out = await this.shell('wm size').catch(() => '');
    const m = /Physical size:\s*(\d+)x(\d+)/i.exec(String(out));
    if (m) return { width: Number(m[1]), height: Number(m[2]) };
    return this.wmSize();
  }

  async androidVersion() {
    return (await this.shell('getprop ro.build.version.release').catch(() => '')).trim();
  }

  async sdkInt() {
    const v = await this.shell('getprop ro.build.version.sdk').catch(() => '0');
    return Number(v.trim()) || 0;
  }

  async screenshot() {
    const { stdout } = await this.exec(['exec-out', 'screencap', '-p'], { binary: true, timeout: 20000 });
    return Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
  }

  async push(local, remote) {
    await this.exec(['push', local, remote], { timeout: 180000 });
  }

  async pull(remote, local) {
    await this.exec(['pull', remote, local], { timeout: 180000 });
  }

  async shellMkdir(remote) {
    await this.shell(`mkdir -p "${remote}"`);
  }

  async listRemote(remote) {
    const out = await this.shell(`ls -l "${remote}" 2>/dev/null`);
    return String(out).split('\n').map((line) => {
      const l = line.trim();
      if (!l || l.startsWith('total ')) return null;
      // Android 的 ls -l 有「含 group」和「不含 group」两种格式，日期可能是
      // "2026-11-12 18:52" 或 "Nov 12 18:52"，用固定正则会全解析不出来。
      // 权限位之后的第 2 个数字即文件大小，最后一段即文件名。
      const parts = l.split(/\s+/);
      if (parts.length < 6 || !/^[\-dl]/.test(parts[0])) return null;
      const sizeIdx = parts.findIndex((p, i) => i >= 2 && /^\d+$/.test(p)
        && /(\d{4}-\d{2}-\d{2}|^[A-Za-z]{3}$)/.test(parts[i + 1] || ''));
      if (sizeIdx < 0) return null;
      const size = Number(parts[sizeIdx]);
      // 文件名在「时:分」token 之后（日期段 2-3 个 token，不固定）
      const timeIdx = parts.findIndex((p, i) => i > sizeIdx && /^\d{1,2}:\d{2}(:\d{2})?$/.test(p));
      const name = parts.slice((timeIdx >= 0 ? timeIdx : sizeIdx + 2) + 1).join(' ');
      return name ? { isDir: parts[0][0] === 'd', size, name } : null;
    }).filter(Boolean);
  }

  /**
   * 带真实 mtime 的远端列表（toybox stat）。
   * ls -l 的日期是「月 日 时:分」，无法可靠换算，会导致同步误判为「每次都变了」。
   * 返回 null 表示设备不支持 stat，调用方应退回 listRemote。
   */
  async listRemoteStat(remote) {
    let out = '';
    try {
      out = await this.shell(`cd "${remote}" 2>/dev/null && find . -type f -exec stat -c '%Y|%s|%n' {} + 2>/dev/null`);
    } catch (_) {
      return null;
    }
    const rows = parseStatList(out);
    if (!rows) return null;
    return rows;
  }

  /** 清除应用数据 */
  async clearData(pkg) {
    await this.shell(`pm clear ${shellQuote(pkg)}`);
  }

  /** 只清理应用缓存，不删除登录态和用户数据；用于应用首次启动异常后的安全重试。 */
  async clearCache(pkg) {
    const q = shellQuote(pkg);
    await this.shell(`cmd package clear --cache-only ${q} 2>/dev/null || pm clear --cache-only ${q}`, { timeout: 8000 });
    return true;
  }

  /** 导出应用数据（Windows/调试版可用 run-as；否则走 adb backup 兜底） */
  async exportAppData(pkg, localTarPath) {
    const remote = `/sdcard/apkstart-tmp-${pkg}.tar`;   // pull 不经设备 shell，路径里不能带引号
    const cmd = `run-as ${shellQuote(pkg)} tar -cf ${shellQuote(remote)} . 2>/dev/null || (cd /data/data/${shellQuote(pkg)} && tar -cf ${shellQuote(remote)} .)`;
    await this.shell(cmd);
    await this.pull(remote, localTarPath);
    await this.shell(`rm -f ${shellQuote(remote)}`).catch(() => {});
    return localTarPath;
  }

  async batteryOptimizeOff(pkg) {
    try { await this.shell(`dumpsys deviceidle whitelist +${shellQuote(pkg)}`); } catch (_) { /* ignore */ }
  }

  /**
   * 把应用申请的运行时权限一次性授掉。
   * 不授会有两个后果：① 首次启动弹系统授权框，用户看到的是「应用没打开」；
   * ② 清过数据（pm clear）之后权限会掉，应用起来就卡在授权页。
   */
  async grantRuntimePermissions(pkg) {
    let dump = '';
    try {
      dump = await this.shell(`dumpsys package ${shellQuote(pkg)}`, { timeout: 20000 });
    } catch (_) {
      return [];
    }
    const lines = String(dump).split(/\r?\n/);
    let inRuntime = false;
    const denied = [];
    for (const line of lines) {
      if (/^\s*runtime permissions:/.test(line)) { inRuntime = true; continue; }
      if (!inRuntime) continue;
      if (/^\s{0,6}\S/.test(line)) break; // 离开 runtime permissions 段
      const m = /^\s+([A-Za-z0-9_.]+):\s*granted=(\w+)/.exec(line);
      if (m && m[2] === 'false') denied.push(m[1]);
    }
    const granted = [];
    // 授权一次发完：pm grant 每条一次进程在 Windows 上要 150ms+，
    // 四五个权限就是 1 秒，而这些命令本身没有任何依赖关系。
    const cmds = [];
    for (const p of denied) cmds.push(`pm grant ${shellQuote(pkg)} ${p}`);
    // 特殊权限走 appops，否则仍然会弹窗
    const ops = ['MANAGE_EXTERNAL_STORAGE', 'SYSTEM_ALERT_WINDOW', 'REQUEST_INSTALL_PACKAGES', 'WRITE_SETTINGS'];
    for (const op of ops) cmds.push(`cmd appops set ${shellQuote(pkg)} ${op} allow`);
    if (cmds.length) {
      await this.shell(cmds.join(' ; '), { timeout: 20000 }).catch(() => '');
      granted.push(...denied);
    }
    return granted;
  }

  /**
   * 进入「就是这个应用」的状态：
   *  - 收起锁屏，避免开机后停在锁屏挡住应用；
   *  - 隐藏状态栏（保留底部导航键，鼠标不在手边时还能点返回/主页）；
   *  - 关掉系统动画，低配机器上体感差别非常大。
   * 全部是 settings 级命令，一次几百毫秒，重复调用无害。
   */
  async prepareForeground() {
    // 以前是 7 条命令串行发，每条都要新起一个 adb 进程（Windows 上 150~250ms），
    // 合计 1~1.7 秒，全压在「点开应用」的等待里。合成一条 shell 后只剩一次往返。
    const cmds = [
      'wm dismiss-keyguard',
      'settings put global policy_control immersive.status=*',
      'settings put secure immersive_mode_confirmations confirmed',
      'settings put global window_animation_scale 0',
      'settings put global transition_animation_scale 0',
      'settings put global animator_duration_scale 0',
      'settings put system screen_off_timeout 2147483647',
    ];
    await this.shell(cmds.join(' ; '), { timeout: 15000 }).catch(() => {});
    return true;
  }

  /** 鼠标右键 / 侧键 / 快捷键映射：走常驻输入通道，右键返回不再有 100ms 级延迟 */
  async _key(code) {
    try {
      await this.input(`input keyevent ${code}`);
    } catch (_) {
      // 运行时刚重启、常驻 shell 还没连上时，退回一次性 adb，不能把这次点击丢掉
      await this.shell(`input keyevent ${code}`, { timeout: 6000 }).catch(() => {});
    }
  }

  async keyBack() { return this._key(4); }
  async keyForward() { return this._key(125); }
  async keyHome() { return this._key(3); }
  async keyRecent() { return this._key(187); }

  /**
   * 横竖屏切换 = 切换「手机排版 / 平板排版」。
   *
   * 正确做法是改**逻辑显示尺寸**（wm size），让安卓以宽屏重新排版：
   *   - 竖屏 720x1280 @320dpi ≈ 360dp 宽 → 手机排版；
   *   - 横屏 1280x720 @320dpi ≈ 640dp 宽 → 平板/分栏排版（>=600dp 就是 tablet）。
   * 同时把 user-rotation 锁回 0，保证画面是正的。
   *
   * 这里既不走模拟器的 Ctrl+←，也不走 emu rotate：那条路只把**画面**转 90°，
   * Android 里还是竖屏，用户看到的就是整屏横躺的文字（emu rotate / user_rotation /
   * 聚焦后发按键，三种都试过，都是这个结果）。改 wm size 才会真正触发重新排版。
   */
  async setOrientation(landscape, { shouldCancel = () => false } = {}) {
    try {
      if (shouldCancel()) return false;
      // 无论哪边，先把自动旋转关掉并把用户旋转锁回 0，画面才不会横躺
      await this.shell('settings put system accelerometer_rotation 0; wm user-rotation lock 0', { timeout: 15000 });
      if (shouldCancel()) return false;
      if (!landscape) {
        await this.shell('wm size reset; wm density reset', { timeout: 15000 });
        return true;
      }
      const sizeOut = await this.shell('wm size', { timeout: 10000 });
      if (shouldCancel()) return false;
      // 注意：重置过之后这里读到的是「Physical size」，用物理尺寸算横屏分辨率
      const m = /Physical size:\s*(\d+)x(\d+)/.exec(sizeOut);
      const w = m ? Math.max(Number(m[1]), Number(m[2])) : 1280;
      const h = m ? Math.min(Number(m[1]), Number(m[2])) : 720;
      const denOut = await this.shell('wm density', { timeout: 10000 });
      if (shouldCancel()) return false;
      const dm = /Physical density:\s*(\d+)/.exec(denOut);
      const dpi = dm ? Number(dm[1]) : 0;
      const cmds = [`wm size ${w}x${h}`];
      if (dpi) cmds.push(`wm density ${dpi}`);
      await this.shell(cmds.join('; '), { timeout: 15000 });
      return true;
    } catch (_) {
      return false;
    }
  }

  /** 授权框还挂在最前面时（用户不在电脑前也能自愈），按返回键收掉 */
  async dismissPermissionDialog() {    try {
      const top = await this.shell('dumpsys activity activities', { timeout: 12000 });
      if (/GrantPermissionsActivity|permissioncontroller/i.test(String(top))) {
        await this.shell('input keyevent 4', { timeout: 6000 }).catch(() => {});
        return true;
      }
    } catch (_) { /* ignore */ }
    return false;
  }

  /**
   * 显示适配：全屏时把 Android 分辨率改成显示器尺寸（内容自动铺满），
   * 窗口模式时恢复竖屏预设。wm 命令是运行时生效的，不需要重启 Android。
   */
  async setDisplaySize(width, height, density) {
    const w = Math.max(320, Math.round(Number(width) || 0));
    const h = Math.max(480, Math.round(Number(height) || 0));
    await this.shell(`wm size ${w}x${h}`);
    if (density) await this.shell(`wm density ${Math.max(120, Math.min(640, Math.round(density)))}`);
    return { w, h };
  }

  async resetDisplaySize() {
    await this.shell('wm size reset').catch(() => {});
    await this.shell('wm density reset').catch(() => {});
  }
}

module.exports = {
  AdbClient, AdbError, parseStatList, friendlyInstallError, friendlyLaunchError,
  componentArg, parseResolvedActivity, shellQuote,
  parseDeviceState, isUnauthorizedError, isTransientBootStateError, parsePmPaths,
};
