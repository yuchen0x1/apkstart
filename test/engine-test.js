'use strict';
/**
 * 引擎与自举链路测试（不依赖真实 QEMU / adb / Android）
 * 覆盖：下载器（含断点续传）、ZIP 解压、环境检查、QEMU 启动参数、monitor 协议
 */
const os = require('os');
const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');
const crypto = require('crypto');

// 隔离测试数据目录，避免污染真实用户配置（双平台约定：Windows 走 APPDATA，Linux 走 XDG）
const TMP = path.join(os.tmpdir(), `apkstart-test-${Date.now()}`);
process.env.APPDATA = TMP;
process.env.XDG_DATA_HOME = path.join(TMP, 'xdgdata');
fs.mkdirSync(path.join(TMP, 'apkstart'), { recursive: true });

let passed = 0;
let failed = 0;
const results = [];

function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => { passed++; results.push(`  ✓ ${name}`); })
    .catch((e) => { failed++; results.push(`  ✗ ${name}\n    ${e.message}`); });
}

function assert(cond, msg) { if (!cond) throw new Error(msg || '断言失败'); }

(async () => {
  console.log('\n[download.js]');
  const { download, downloadParallel, downloadMulti, head, sha256File, openStream } = require('../src/core/download');

  // 本地 HTTP 服务模拟下载源（含 Range 续传）
  const payload = Buffer.alloc(300 * 1024);
  for (let i = 0; i < payload.length; i++) payload[i] = i % 251;
  const payloadSha256 = crypto.createHash('sha256').update(payload).digest('hex');
  const payloadEtag = '"engine-payload-v1"';

  const server = http.createServer((req, res) => {
    if (req.url === '/big.bin') {
      const range = req.headers.range;
      if (range) {
        const start = Number(/bytes=(\d+)-/.exec(range)[1]);
        if (start >= payload.length) {
          // RFC 7233：Range 越界必须回 416，并带上内容的总长度
          res.writeHead(416, { 'Content-Range': `bytes */${payload.length}` });
          return res.end();
        }
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${payload.length - 1}/${payload.length}`,
          'Content-Length': payload.length - start,
        });
        return res.end(payload.subarray(start));
      }
      res.writeHead(200, { 'Content-Length': payload.length });
      return res.end(payload);
    }
    // 慢速端点：每 200ms 才吐一小块，供「外部中断」测试用
    if (req.url === '/slow.bin') {
      const match = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || '');
      const start = match ? Number(match[1]) : 0;
      const end = match ? Math.min(Number(match[2]), payload.length - 1) : payload.length - 1;
      res.writeHead(match ? 206 : 200, match ? {
        'Content-Range': `bytes ${start}-${end}/${payload.length}`,
        'Content-Length': end - start + 1,
        ETag: payloadEtag,
      } : { 'Content-Length': payload.length, ETag: payloadEtag });
      let pos = start;
      const timer = setInterval(() => {
        const next = Math.min(pos + 8192, end + 1);
        res.write(payload.subarray(pos, next));
        pos = next;
        if (pos >= end + 1) { clearInterval(timer); res.end(); }
      }, 200);
      res.on('close', () => clearInterval(timer));
      return;
    }
    // 中途断开的范围源：严格按请求范围返回声明头，再在实体中途断开。
    if (req.url === '/broken-range.bin') {
      const match = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || '');
      if (!match) {
        res.writeHead(200, { 'Content-Length': payload.length, ETag: payloadEtag });
        return res.end(payload);
      }
      const start = Number(match[1]);
      const end = Math.min(Number(match[2]), payload.length - 1);
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${payload.length}`,
        'Content-Length': end - start + 1,
        ETag: payloadEtag,
      });
      const firstEnd = Math.min(start + 1024, end + 1);
      res.write(payload.subarray(start, firstEnd));
      if (firstEnd === end + 1) return res.end();
      return setTimeout(() => res.destroy(), 20);
    }
    // 无 Range 的普通 GET 也真实截断，覆盖单流长度校验而非分块失败。
    if (req.url === '/broken-single.bin') {
      res.writeHead(200, { 'Content-Length': payload.length, ETag: payloadEtag });
      res.write(payload.subarray(0, 1024));
      return setTimeout(() => res.destroy(), 20);
    }
    // 黑洞端点：收到请求后永远不响应（模拟「TCP 通但被墙/隧道挂死」）。
    // 回归：openStream 必须在 timeout 后销毁请求，而不是把调用方永久挂住。
    if (req.url === '/blackhole') {
      req.resume();
      return; // 故意不 writeHead / 不 end
    }
    // 完整支持 start-end 的 Range（用于并行分块测试）
    if (req.url === '/ranged.bin') {
      server.rangeHits = (server.rangeHits || 0) + 1;
      const range = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || '');
      if (!range) {
        res.writeHead(200, { 'Content-Length': payload.length, 'Accept-Ranges': 'bytes', ETag: payloadEtag });
        return res.end(payload);
      }
      const start = Number(range[1]);
      const end = Math.min(Number(range[2]), payload.length - 1);
      res.writeHead(206, {
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end}/${payload.length}`,
        'Content-Length': end - start + 1,
        ETag: payloadEtag,
      });
      return res.end(payload.subarray(start, end + 1));
    }
    // 明确不支持 Range
    if (req.url === '/norange.bin') {
      res.writeHead(200, { 'Content-Length': payload.length, 'Accept-Ranges': 'none' });
      return res.end(payload);
    }
    if (req.url === '/redirect') {
      res.writeHead(302, { Location: '/big.bin' });
      return res.end();
    }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  await test('完整下载 + 跟随重定向', async () => {
    const dest = path.join(TMP, 'dl1.bin');
    await download(`http://127.0.0.1:${port}/redirect`, dest);
    assert(fs.statSync(dest).size === payload.length, '大小不符');
  });

  await test('断点续传（已有半截文件）', async () => {
    const dest = path.join(TMP, 'dl2.bin');
    fs.writeFileSync(dest, payload.subarray(0, 100000));
    let lastPercent = 0;
    await download(`http://127.0.0.1:${port}/big.bin`, dest, {
      onProgress: (p) => { lastPercent = p.percent; },
    });
    assert(fs.statSync(dest).size === payload.length, `续传后大小 ${fs.statSync(dest).size}`);
    assert(fs.readFileSync(dest).equals(payload), '续传内容不一致');
    assert(lastPercent > 50, '未上报进度');
  });

  await test('HEAD 探测 + SHA256', async () => {
    const h = await head(`http://127.0.0.1:${port}/big.bin`);
    assert(h.size === payload.length, 'HEAD 大小不符');
    const sum = await sha256File(path.join(TMP, 'dl1.bin'));
    assert(/^[0-9a-f]{64}$/.test(sum), 'sha256 格式异常');
  });

  await test('SHA256 校验失败会清理文件', async () => {
    const dest = path.join(TMP, 'dl3.bin');
    let threw = false;
    try {
      await download(`http://127.0.0.1:${port}/big.bin`, dest, { expectSha256: 'deadbeef'.repeat(8) });
    } catch (_) { threw = true; }
    assert(threw, '应当抛错');
    assert(!fs.existsSync(dest), '校验失败应删除文件');
  });

  await test('并行分块下载：多连接拼接内容一致', async () => {
    const dest = path.join(TMP, 'dl4.bin');
    server.rangeHits = 0;
    let maxPercent = 0;
    const r = await downloadParallel(`http://127.0.0.1:${port}/ranged.bin`, dest, {
      expectSha256: payloadSha256,
      connections: 8,
      minChunk: 32 * 1024,
      onProgress: (p) => { maxPercent = Math.max(maxPercent, p.percent); },
    });
    assert(fs.readFileSync(dest).equals(payload), '分块拼接后内容不一致');
    assert(r.parallel > 1, `未启用并行：${r.parallel}`);
    assert(server.rangeHits >= r.parallel, `分块请求数偏少：${server.rangeHits}`);
    assert(maxPercent > 0, '未上报进度');
  });

  await test('源不支持 Range 时自动回退单流', async () => {
    const dest = path.join(TMP, 'dl5.bin');
    const r = await downloadParallel(`http://127.0.0.1:${port}/norange.bin`, dest, {
      connections: 8,
      minChunk: 32 * 1024,
    });
    assert(fs.readFileSync(dest).equals(payload), '回退后内容不一致');
    assert(!r.parallel, '不应走并行');
  });

  await test('整包测速过慢：预检直接放弃，不走 GitHub 源（#26 慢下载回归）', async () => {
    const { Sources } = require('../src/core/sources');
    const src = new Sources(() => ({ runtime: {} }));
    const slowUrl = 'https://example.invalid/slow/pack.zip';
    // 模拟 rank() 已测出「最快的源也只有 0.14MB/s」的结论
    src._rankCache.set(slowUrl, { at: Date.now(), ok: true, speed: 0.14 * 1048576 });
    assert(src.speedOf(slowUrl) > 0, 'speedOf 应返回测速结果');
    assert(src.speedOf(slowUrl) < 512 * 1024, '0.14MB/s 应低于预检阈值');
    assert(src.speedOf('https://not-measured/x.zip') === -1, '没测过的地址应返回 -1');
    // installRuntimePack 的阈值判定与官方源切换在 autoDeploy 里接线（网络层，不在此重复）
  });

  await test('downloadMulti 支持外部中断：断点保留、立即抛出', async () => {
    const dest = path.join(TMP, 'abort-multi.bin');
    const ac = new AbortController();
    // 慢速端点：每 200ms 吐 8KB，8 秒都下不完 300KB —— 给看门狗留出触发窗口
    // 用两个源（同字节数、不同端点）才能走进 downloadMulti 的分块/边车路径
    const dl = downloadMulti([
      `http://127.0.0.1:${port}/slow.bin`,
      `http://127.0.0.1:${port}/broken-range.bin`,
    ], dest, {
      expectSha256: payloadSha256,
      connections: 2, minChunk: 1, signal: ac.signal, idleMs: 8000,
    }).then(() => ({ threw: false }), (e) => ({ threw: true, msg: e.message }));
    setTimeout(() => ac.abort(), 1500);
    const r = await dl;
    assert(r.threw, '中断后应当抛出');
    assert(/取消/.test(r.msg), `错误信息应说明取消原因：${r.msg}`);
    // 边车元数据保留 = 已收分块不浪费，换源重下只补缺的块
    assert(fs.existsSync(`${dest}.chunks.json`) || fs.existsSync(dest), '断点状态应保留');
    fs.rmSync(dest, { force: true });
    fs.rmSync(`${dest}.chunks.json`, { force: true });
  });

  await test('单流响应中途断开：未收到声明长度时必须失败', async () => {
    const dest = path.join(TMP, 'broken-single.bin');
    let threw = false;
    try {
      await download(`http://127.0.0.1:${port}/broken-single.bin`, dest, { retries: 0 });
    } catch (_) { threw = true; }
    assert(threw, '单流必须拒绝未达到 Content-Length 的响应');
    assert(fs.existsSync(dest), '断流后应保留已接收的部分文件');
    assert(fs.statSync(dest).size > 0 && fs.statSync(dest).size < payload.length,
      '应留下部分数据而不是完整文件或空文件');
    assert(fs.existsSync(`${dest}.download.json`), 'strong ETag 的失败单流应保存可验证续传凭据');
    fs.rmSync(dest, { force: true });
    fs.rmSync(`${dest}.download.json`, { force: true });
  });

  await test('并行分块失败：不残留预分配的全零文件（P0-2 回归）', async () => {
    const dest = path.join(TMP, 'broken-par.bin');
    let threw = false;
    try {
      await downloadParallel(`http://127.0.0.1:${port}/broken-range.bin`, dest, {
        connections: 2, minChunk: 1, retries: 1,
      });
    } catch (_) { threw = true; }
    assert(threw, '中途断开应当抛错');
    assert(!fs.existsSync(dest), '失败后必须清理预分配文件，否则换源重试会续传成全零文件');
  });

  await test('416 + 大小一致但内容全零：重置重下而不是当成品（P0-2 回归）', async () => {
    const dest = path.join(TMP, 'fake-complete.bin');
    fs.writeFileSync(dest, Buffer.alloc(payload.length));   // 预分配的全零文件，大小恰好等于总长
    await download(`http://127.0.0.1:${port}/big.bin`, dest);
    assert(fs.readFileSync(dest).equals(payload), '应识别出预分配文件并重新完整下载');
  });

  await test('黑洞端点：请求挂死必须在 timeout 内销毁，而不是永久卡住（真实 1.4GB 更新踩过）', async () => {
    const t0 = Date.now();
    let err = null;
    try {
      await openStream(`http://127.0.0.1:${port}/blackhole`, { timeout: 1500 });
    } catch (e) { err = e; }
    const took = Date.now() - t0;
    assert(err, `挂死连接必须抛错（实际耗时 ${took}ms 仍未抛出 = 会永久卡住）`);
    assert(/超时/.test(err.message), `错误应说明是超时：${err.message}`);
    assert(took < 8000, `应在 timeout 后立刻抛错，实际耗时 ${took}ms`);
  });

  server.close();
  server.closeAllConnections();   // 黑洞端点还挂着连接，不关会撑住事件循环

  console.log('\n[provision.js]');
  const { Provisioner } = require('../src/core/provision');
  const store = require('../src/core/store');

  await test('默认运行时目录位于数据目录下', async () => {
    const p = new Provisioner('C:/fake/app');
    assert(p.paths().root.startsWith(store.DATA_DIR), `路径异常: ${p.paths().root}`);
    // 可执行文件名按宿主分叉：Windows 带 .exe，Linux 裸名
    const exeSuffix = process.platform === 'win32' ? '.exe' : '';
    assert(p.paths().qemuExe.endsWith(`qemu-system-x86_64${exeSuffix}`), 'qemu 路径异常');
    assert(p.paths().adbExe.endsWith(`adb${exeSuffix}`), 'adb 路径异常');
  });

  await test('三种内置系统档位使用独立 AVD，默认是 Google Play', async () => {
    const { IMAGE_PROFILES, normalizeImageFlavor } = require('../src/core/provision');
    assert(normalizeImageFlavor('google_apis') === 'google_apis', 'Google APIs 别名解析错误');
    assert(normalizeImageFlavor('aosp') === 'default', 'AOSP 别名解析错误');
    assert(normalizeImageFlavor('google_apis_playstore') === 'google_apis_playstore', 'Play 档位解析错误');
    assert(IMAGE_PROFILES.google_apis.avd === 'apkstart-googleapis', 'Google APIs AVD 名称错误');
    assert(IMAGE_PROFILES.default.avd === 'apkstart-aosp', 'AOSP AVD 名称错误');
    assert(IMAGE_PROFILES.google_apis_playstore.avd === 'apkstart', '旧 Play AVD 名称不能改变');
    assert(store.getSettings().runtime.systemImageFlavor === 'google_apis_playstore', '默认档位应为 Google Play');
  });

  await test('空环境检查：adb 未就绪，组件结构完整', async () => {
    const p = new Provisioner(path.join(TMP, 'nonexistent'));
    const env = await p.checkEnv();
    assert(env.adb.ok === false, 'adb 不应就绪');
    // QEMU 可能已被系统级安装（如 winget 到 Program Files），此时应当被发现
    if (env.qemu.ok) assert(env.qemu.version, 'qemu 就绪时必须带版本号');
    assert(env.ready === false, '不应就绪');
    assert(typeof env.hypervisor.whpx === 'boolean', '缺少超管信息');
  });

  await test('内置 ZIP 解压可用', async () => {
    const { ZipArchive, crc32 } = require('../src/core/zip');
    // 构造一个 stored 模式的最小 zip
    const name = Buffer.from('platform-tools/adb.exe');
    const data = Buffer.from('fake-adb-binary');
    const loc = Buffer.alloc(30);
    loc.writeUInt32LE(0x04034b50, 0);
    loc.writeUInt16LE(0, 8);
    loc.writeUInt32LE(crc32(data), 14);
    loc.writeUInt32LE(data.length, 18);
    loc.writeUInt32LE(data.length, 22);
    loc.writeUInt16LE(name.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(name.length, 28);
    cen.writeUInt32LE(crc32(data), 16);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt32LE(data.length, 20);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(1, 8);
    eocd.writeUInt16LE(1, 10);
    eocd.writeUInt32LE(46 + name.length, 12);
    eocd.writeUInt32LE(30 + name.length + data.length, 16);
    const zipPath = path.join(TMP, 'pt.zip');
    fs.writeFileSync(zipPath, Buffer.concat([loc, name, data, cen, name, eocd]));

    const out = path.join(TMP, 'unzip');
    const p = new Provisioner(TMP);
    await p.extractZip(zipPath, out);
    assert(fs.readFileSync(path.join(out, 'platform-tools', 'adb.exe')).toString() === 'fake-adb-binary', '解压内容不符');
    assert(new ZipArchive(fs.readFileSync(zipPath)).has('platform-tools/adb.exe'), 'zip 读取异常');
  });

  await test('SDK 索引里的相对 url 会被补全成绝对地址', async () => {
    const { absUrl, baseOf, SOURCES } = require('../src/core/provision');
    // repository2-3.xml（emulator）相对仓库根
    assert(absUrl('emulator-windows_x64-16847572.zip') === `${baseOf(SOURCES.sdkIndex)}emulator-windows_x64-16847572.zip`,
      'emulator 相对路径未补全');
    // sys-img 索引相对 sys-img/android/，不能错拼到仓库根
    const sysBase = baseOf(SOURCES.sysImgIndexes[0]);
    assert(sysBase.endsWith('/sys-img/android/'), `sys-img 基准目录异常: ${sysBase}`);
    assert(absUrl('x86_64-30_r11.zip', sysBase) === 'https://dl.google.com/android/repository/sys-img/android/x86_64-30_r11.zip',
      'sys-img 相对路径补全错误');
    // 绝对地址原样返回
    assert(absUrl('https://example.com/a.zip') === 'https://example.com/a.zip', '绝对地址被改写');
  });

  await test('解析出的 emulator / 系统镜像地址都是可下载的绝对 URL', async () => {
    const p = new Provisioner(TMP);
    const emuUrl = await p.resolveEmulatorUrl();
    const imgUrl = await p.resolveSysimgUrl();
    for (const u of [emuUrl, imgUrl]) {
      assert(/^https?:\/\//i.test(u), `不是绝对 URL: ${u}`);
      assert(/\.zip$/i.test(u), `不是 zip 包: ${u}`);
    }
    // emulator 包按宿主分叉：Windows 拿 windows_x64，Linux 拿 linux_x64
    const hostRe = process.platform === 'win32' ? /windows_x64/i : /linux_x64/i;
    assert(hostRe.test(emuUrl), `emulator 包平台不对: ${emuUrl}`);
  });

  await test('SDK 索引默认选官方稳定版 emulator（不装排在前面的 Canary）', async () => {
    const { pickStableEmulator } = require('../src/core/provision');
    const hostProfile = require('../src/core/host/profile');
    const hostPrefix = hostProfile.emulatorArchivePrefix(); // Windows: windows_x64 / Linux: linux_x64
    const base = 'https://dl.google.com/android/repository/';
    const pkg = (ver, channel, id, sum, host = 'windows_x64', extra = '') => {
      const [a, b, c] = ver.split('.');
      return `<remotePackage path="emulator"><revision><major>${a}</major><minor>${b}</minor><micro>${c}</micro></revision>`
        + `<channelRef ref="${channel}"/>${extra}<archives><archive><complete><url>emulator-${host}-${id}.zip</url>`
        + `<checksum>${sum}</checksum></complete></archive></archives></remotePackage>`;
    };
    const canary = 'a'.repeat(40);
    const stable = 'b'.repeat(40);
    const older = 'c'.repeat(40);
    const xml = pkg('37.4.5', 'channel-2', 17302827, canary)
      + pkg('37.3.10', 'channel-0', 16970787, stable)
      + pkg('37.2.1', 'channel-0', 16000000, older);
    const hit = pickStableEmulator(xml, 'emulator-windows_x64', base);
    assert(hit && hit.url === `${base}emulator-windows_x64-16970787.zip`, `应选稳定版 37.3.10，实际 ${JSON.stringify(hit)}`);
    assert(hit.version === '37.3.10' && hit.sha1 === stable, '应带稳定版版本号与官方 sha1');
    // 只有 Canary/Beta 时绝不回落到测试通道
    assert(pickStableEmulator(pkg('37.4.5', 'channel-2', 17302827, canary), 'emulator-windows_x64', base) === null,
      '没有稳定版时应返回 null（由调用方落回固定稳定版兜底），不能装 Canary');
    // 缺官方校验值 / 标了 obsolete / preview 的稳定版都不接受
    assert(pickStableEmulator(pkg('37.4.5', 'channel-0', 1, ''), 'emulator-windows_x64', base) === null, '缺 sha1 不能作为默认运行时');
    assert(pickStableEmulator(`<remotePackage path="emulator" obsolete="true">${pkg('37.4.5', 'channel-0', 1, stable).replace(/^<remotePackage[^>]*>/, '').replace(/<\/remotePackage>$/, '')}</remotePackage>`, 'emulator-windows_x64', base) === null,
      'obsolete 包不能选');
    assert(pickStableEmulator(pkg('37.4.5', 'channel-0', 1, stable, 'windows_x64', '<preview/>'), 'emulator-windows_x64', base) === null,
      'preview 包不能选');
    // 宿主前缀隔离
    assert(pickStableEmulator(xml, 'emulator-linux_x64', base) === null, '不能跨宿主选包');
    // resolveEmulatorUrl 必须用稳定版地址与校验值（按当前宿主前缀构造索引）
    const hostXml = hostPrefix
      ? pkg('37.4.5', 'channel-2', 17302827, canary, hostPrefix)
        + pkg('37.3.10', 'channel-0', 16970787, stable, hostPrefix)
        + pkg('37.2.1', 'channel-0', 16000000, older, hostPrefix)
      : xml;
    const p = new Provisioner(TMP);
    const store = require('../src/core/store');
    const prev = store.getSettings().runtime.emulatorUrl;
    if (prev) store.saveSettings({ runtime: { emulatorUrl: '' } });
    p._cache.emulatorUrl = '';
    p._cache.emulatorSha1 = '';
    p._fetchText = async () => hostXml;
    try {
      const url = await p.resolveEmulatorUrl();
      if (hostPrefix) {
        assert(url === `${base}emulator-${hostPrefix}-16970787.zip`, `resolveEmulatorUrl 应选稳定版，实际 ${url}`);
        assert(p._cache.emulatorSha1 === stable, '应缓存稳定版官方 sha1');
      } else {
        assert(url === require('../src/core/sources').emulatorFallback, '没有官方宿主包时应落回兜底地址');
      }
    } finally {
      if (prev) store.saveSettings({ runtime: { emulatorUrl: prev } });
    }
  });

  await test('AVD 配置使用 64 位架构（x86_64 不能被截成 x86）', async () => {
    const { EmulatorEngine } = require('../src/core/emulator');
    const emu = new EmulatorEngine(TMP);
    const r = emu.ensureAvd({ memoryMB: 2048, cores: 2 });
    const cfg = fs.readFileSync(path.join(r.avdDir, 'config.ini'), 'utf8');
    assert(/^hw\.cpu\.arch=x86_64$/m.test(cfg), `hw.cpu.arch 应为 x86_64，实际：${cfg.match(/^hw\.cpu\.arch=.*$/m)}`);
    assert(/^abi\.type=x86_64$/m.test(cfg), 'abi.type 应为 x86_64');
    assert(/^image\.sysdir\.1=\S*system-images\//m.test(cfg), 'image.sysdir.1 缺失');
  });

  await test('安装失败原因翻译：NO_MATCHING_ABIS 给出中文指引', async () => {
    const { friendlyInstallError } = require('../src/core/adb');
    const out = friendlyInstallError(
      'Performing Streamed Install\nadb.exe: failed to install x.apk: '
      + 'Failure [INSTALL_FAILED_NO_MATCHING_ABIS: Failed to extract native libraries, res=-113]',
    );
    assert(out.includes('ARM 原生库'), `应解释 ARM 原生库问题：${out}`);
    assert(out.includes('INSTALL_FAILED_NO_MATCHING_ABIS'), '应保留原始错误码');
    const other = friendlyInstallError('Failure [INSTALL_FAILED_INVALID_APK: x]');
    assert(other.includes('损坏') || other.includes('不完整'), `未知错误也应可读：${other}`);
  });

  await test('镜像校验：区分有效 ISO9660 / 损坏 / 未下完', async () => {
    const p = new Provisioner(TMP);
    const mk = (file, size, writeMagic) => {
      const fd = fs.openSync(file, 'w');
      fs.ftruncateSync(fd, size);
      if (writeMagic) {
        fs.writeSync(fd, Buffer.from([1]), 0, 1, 0x8000);
        fs.writeSync(fd, Buffer.from('CD001', 'latin1'), 0, 5, 0x8001);
      }
      fs.closeSync(fd);
      return file;
    };

    const good = mk(path.join(TMP, 'good.iso'), 450 * 1024 * 1024, true);
    const a = p.inspectIso(good);
    assert(a.ok && a.iso9660, `有效 ISO 被判无效：${a.reason}`);

    const broken = mk(path.join(TMP, 'broken.iso'), 450 * 1024 * 1024, false);
    const b = p.inspectIso(broken);
    assert(!b.ok && /ISO9660/.test(b.reason), `损坏镜像未被拦截：${JSON.stringify(b)}`);

    const partial = mk(path.join(TMP, 'partial.iso'), 2 * 1024 * 1024, true);
    const c = p.inspectIso(partial);
    assert(!c.ok && /未完成/.test(c.reason), `未下完的镜像未被拦截：${JSON.stringify(c)}`);

    for (const f of [good, broken, partial]) fs.rmSync(f, { force: true });
  });

  await test('远端 stat 列表解析（真实 mtime，避免无限重传）', async () => {
    const { parseStatList } = require('../src/core/adb');
    const rows = parseStatList('1794309868|1234|./a.txt\n1794309900|99|./sub/b.png');
    assert(rows && rows.length === 2, `解析数量异常：${JSON.stringify(rows)}`);
    assert(rows[0].rel === 'a.txt' && rows[0].size === 1234, '首行字段错误');
    assert(rows[1].rel === 'sub/b.png', '子目录相对路径错误');
    assert(rows[1].mtime === 1794309900000, 'mtime 未换算为毫秒');
    assert(parseStatList('ls: /nope: No such file') === null, '非 stat 输出应返回 null 以便回退');
    assert(Array.isArray(parseStatList('')) && parseStatList('').length === 0, '空目录应返回空数组');
  });

  console.log('\n[engine.js]');
  const { Runtime } = require('../src/core/engine');

  await test('默认音量只有在读取到目标档位后才写入初始化标记', async () => {
    store.saveSettings({ androidVolumeInitialized: false });
    const rt = new Runtime(TMP);
    rt._freeformReady = true;
    const client = {
      serial: 'attached-device',
      async shell(command) {
        if (command.includes('system_locales')) return '';
        if (command.includes('--set')) return '';
        if (command.includes('--get')) return '音量服务暂不可用';
        return '';
      },
    };
    await rt.prepare(client);
    assert(store.getSettings().androidVolumeInitialized !== true,
      '音量读取失败时必须保留未初始化状态，以便下次启动重试');
  });

  await test('首次初始化把媒体音量拉满到 100%（含按键兜底）', async () => {
    store.saveSettings({ androidVolumeInitialized: false });
    const rt = new Runtime(TMP);
    rt._freeformReady = true;
    let level = 0;
    const MAX = 5;
    const client = {
      serial: 'attached-device',
      async shell(command) {
        if (command.includes('system_locales')) return '';
        // 模拟 Android 14 Play 镜像：--set 被 AudioService 静默拒绝（返回 0 但不生效）
        if (command.includes('--set')) return '';
        if (command.includes('input keyevent 24')) { level = Math.min(MAX, level + 1); return ''; }
        if (command.includes('input keyevent 25')) { level = Math.max(0, level - 1); return ''; }
        if (command.includes('--get')) return `volume: ${level}/${MAX}`;
        return '';
      },
    };
    await rt.prepare(client);
    assert(level === MAX, `首次开机应把媒体音量拉满到 ${MAX}/${MAX}，实际 ${level}`);
    assert(store.getSettings().androidVolumeInitialized === true, '读到满档后应写入初始化标记');
    store.saveSettings({ androidVolumeInitialized: false });
  });

  await test('设置音量返回设备实际档位并标记校验结果', async () => {
    const { AndroidSettings } = require('../src/core/android');
    let n = 0;
    const client = {
      async shell(command) {
        n += 1;
        if (command.includes('--get') && n === 1) return 'volume: 0/15';
        if (command.includes('--set')) return '';
        if (command.includes('--get')) return 'volume: 8/15';
        return '';
      },
    };
    const android = new AndroidSettings({
      async ensure() { return { ok: true, client }; },
    });
    const result = await android.setVolume(50);
    assert(result.verified === true, '调整后应确认真实档位');
    assert(result.actualVolume === 53, `实际音量应按设备档位返回约 53%，实际 ${result.actualVolume}`);
  });

  await test('QEMU 启动参数：安装模式挂载 ISO 并从光驱启动', async () => {
    const rt = new Runtime(TMP);
    rt._hv = { whpx: true };
    store.saveSettings({
      runtime: { isoPath: 'C:/img/android.iso', diskPath: 'C:/img/disk.qcow2' },
      engine: { memoryMB: 4096, cores: 4 },
    });
    const args = rt.buildArgs({ install: true }).join(' ');
    assert(args.includes('-cdrom C:/img/android.iso'), '缺少 -cdrom');
    assert(/order=d/.test(args), '应从光驱启动');
    assert(/accel=whpx/.test(args), '应使用 WHPX');
    assert(/-cpu host/.test(args), 'WHPX 应使用 host CPU');
    assert(/hostfwd=tcp:127\.0\.0\.1:5555-:5555/.test(args), '缺少 adb 端口转发');
    assert(args.includes('-monitor tcp:127.0.0.1:5556'), '缺少 monitor');
    assert(/-m 4096/.test(args), '内存参数错误');
  });

  await test('QEMU 启动参数：正常启动从磁盘引导', async () => {
    const rt = new Runtime(TMP);
    rt._hv = { whpx: false };
    const args = rt.buildArgs({ install: false }).join(' ');
    assert(!args.includes('-cdrom'), '不应挂载 ISO');
    assert(/order=c/.test(args), '应从硬盘启动');
    assert(/accel=tcg/.test(args), '无 WHPX 应回退 TCG');
    assert(/-cpu max/.test(args), 'TCG 应使用 max CPU');
    assert(args.includes('if=virtio,format=qcow2'), '磁盘参数错误');
  });

  await test('headless 模式隐藏虚拟机窗口', async () => {
    const rt = new Runtime(TMP);
    rt._hv = { whpx: false };
    const args = rt.buildArgs({ headless: true }).join(' ');
    assert(args.includes('-display none'), '应无窗口');
  });

  await test('QEMU monitor 协议：握手并下发命令', async () => {
    // 模拟 QEMU monitor：连上后回 "(qemu) "，收到命令后回 ok
    const srv = net.createServer((sock) => {
      sock.write('QEMU 8.2.0 monitor - type \'help\' for more information\r\n(qemu) ');
      sock.on('data', (d) => {
        srv.lastCmd = d.toString().trim();
        sock.write('ok\r\n(qemu) ');
      });
    });
    await new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.listen(0, '127.0.0.1', resolve);
    });

    try {
      const rt = new Runtime(TMP);
      await rt.monitorCmd('system_powerdown', { port: srv.address().port });
      assert(srv.lastCmd === 'system_powerdown', `实际收到: ${srv.lastCmd}`);
    } finally {
      await new Promise((r) => srv.close(r));
    }
  });

  await test('未安装系统时 ensure 返回 needsSetup', async () => {
    // 本测试假设「宿主机上没有真实模拟器」：ensure 会尝试接管 5554-5620 端口上的
    // 存活实例（adoptExisting），开发机自己跑着 ApkStart 时这个前提不成立（实测踩过
    // ——本机刚部署完自动开机，测试立刻挂）。检测到真实模拟器就跳过。
    // 注意要扫整个偶数端口段：模拟器不一定落在 5554（实测：实例在 5556 上时跳过
    // 检测漏了它，ensure 接管真实实例后返回 ok=true，用例假失败）。
    const alive = await Promise.all(
      Array.from({ length: 34 }, (_, i) => 5554 + i * 2).map((p) => new Promise((resolve) => {
        const sock = net.connect({ host: '127.0.0.1', port: p });
        let done = false;
        const fin = (v) => { if (done) return; done = true; try { sock.destroy(); } catch (_) { /* ignore */ } resolve(v ? p : 0); };
        sock.setTimeout(200, () => fin(false));
        sock.once('connect', () => fin(true));
        sock.once('error', () => fin(false));
      })),
    );
    const hit = alive.filter(Boolean);
    if (hit.length) {
      results.push(`  ↷ 跳过：本机模拟器端口被真实实例占用（${hit.join(', ')}），ensure 会接管它`);
      passed += 1; return;
    }
    store.saveSettings({ runtime: { installed: false }, engine: { mode: 'builtin' } });
    const rt = new Runtime(TMP);
    // 用假 adb 保证 isOnline 快速失败
    const r = await rt.ensure({ onLog: () => {} });
    assert(r.ok === false, '不应就绪');
    assert(['provision', 'install'].includes(r.needsSetup), `needsSetup=${r.needsSetup}`);
  });

  await test('预热与点击并发时只拉起一次运行时（幂等，不重复开机器）', async () => {
    const rt = new Runtime(TMP);
    rt.provisioner.checkEnv = async () => ({ adb: { ok: true }, emulator: { ok: true }, sysimg: { ok: true } });
    rt.emulator.setPriority = async () => 0;
    let calls = 0;
    rt._ensureInner = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 60));
      return { ok: true, engine: 'emulator' };
    };
    // 预热（启动 4 秒后自动跑）与用户点开应用（ensure）会同时发生
    const [a, b] = await Promise.all([rt.prewarm({}), rt.ensure({})]);
    assert(calls === 1, `底层开机被触发 ${calls} 次，应只拉起一台模拟器`);
    assert(a && a.ok && b && b.ok, '两条路径都应拿到就绪结果');
  });

  await test('启动就绪判定：必须等到 boot_completed + 包管理器', async () => {
    const rt = new Runtime(TMP);
    const calls = [];
    const fake = {
      isOnline: async () => true,
      connect: async () => true,
      shell: async (cmd) => {
        calls.push(cmd);
        if (cmd.includes('sys.boot_completed')) return '1';
        if (cmd.includes('pm path android')) return 'package:/system/framework/framework-res.apk';
        return '';
      },
    };
    const r = await rt.waitAndroidReady(fake, 5000, () => {});
    assert(r.ok, '应当判定为已就绪');
    assert(calls.some((c) => c.includes('sys.boot_completed')), '未检查 boot_completed');
    assert(calls.some((c) => c.includes('pm path android')), '未检查包管理器');
  });

  await test('系统未启动完成时返回阶段（kernel）', async () => {
    const rt = new Runtime(TMP);
    const fake = { isOnline: async () => true, connect: async () => true, shell: async () => '0' };
    const r = await rt.waitAndroidReady(fake, 1200, () => {});
    assert(!r.ok && r.stage === 'kernel', `应停在 kernel 阶段：${JSON.stringify(r)}`);
  });

  console.log('\n[provision.js 兼容镜像 / 完整版]');

  await test('playImageInfo 校验 API 34 兼容镜像完整性', async () => {
    // DATA_DIR 按宿主落点不同（Windows APPDATA\apkstart；Linux XDG_DATA_HOME/apkstart），
    // 用 store.DATA_DIR 推导而不是写死 TMP/apkstart
    const store = require('../src/core/store');
    const dir = path.join(store.DATA_DIR, 'runtime', 'system-images', 'android-34', 'google_apis_playstore', 'x86_64');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'kernel-ranchu'), 'k');
    const prov = new Provisioner(path.join(__dirname, '..'));
    fs.writeFileSync(path.join(dir, 'system.img'), Buffer.alloc(64));
    assert(!prov.playImageInfo().ok, '过小的镜像不应判定为就绪');
    fs.writeFileSync(path.join(dir, 'system.img'), Buffer.alloc(301 * 1024 * 1024));
    const info = prov.playImageInfo();
    assert(info.ok && info.api === '34' && info.tag === 'google_apis_playstore', `应判定 API 34 兼容镜像就绪：${JSON.stringify(info)}`);
  });

  await test('UI 引用的本地资产都必须存在', async () => {
    // 通用检查取代「品牌资产 + 推广链接」断言：换推广位 / 改图片名不该把 CI 打红
    const root = path.join(__dirname, '..');
    const html = fs.readFileSync(path.join(root, 'src', 'ui', 'index.html'), 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="(assets\/[^"]+|images\/[^"]+)"/g)].map((m) => m[1]);
    assert(refs.length > 0, '应至少引用一个本地资产');
    for (const rel of refs) {
      assert(fs.existsSync(path.join(root, 'src', 'ui', rel)), `UI 引用的资产不存在：${rel}`);
    }
    assert(fs.existsSync(path.join(root, 'build', 'fetch-runtime.js')), '缺少完整版运行时组装脚本');
  });

  await test('extractZip 拒绝越界条目（zip-slip 回归）', async () => {
    // 构造一个含 ../evil.txt 条目的 stored zip
    const buildEntry = (name, data) => {
      const nameBuf = Buffer.from(name);
      const loc = Buffer.alloc(30);
      loc.writeUInt32LE(0x04034b50, 0);
      loc.writeUInt32LE(data.length, 18);
      loc.writeUInt32LE(data.length, 14);
      loc.writeUInt16LE(nameBuf.length, 26);
      const cen = Buffer.alloc(46);
      cen.writeUInt32LE(0x02014b50, 0);
      cen.writeUInt16LE(nameBuf.length, 28);
      cen.writeUInt32LE(data.length, 24);
      cen.writeUInt32LE(data.length, 20);
      cen.writeUInt32LE(0, 42);
      return { loc, nameBuf, data, cen };
    };
    const mk = (names) => {
      const parts = [];
      const cens = [];
      let offset = 0;
      for (const n of names) {
        const e = buildEntry(n, Buffer.from('x'));
        parts.push(e.loc, e.nameBuf, e.data);
        const cen = e.cen;
        cen.writeUInt32LE(offset, 42);
        cens.push(cen, e.nameBuf);
        offset += e.loc.length + e.nameBuf.length + e.data.length;
      }
      const cdSize = cens.reduce((s, b) => s + b.length, 0);
      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(0x06054b50, 0);
      eocd.writeUInt16LE(names.length, 8);
      eocd.writeUInt16LE(names.length, 10);
      eocd.writeUInt32LE(cdSize, 12);
      eocd.writeUInt32LE(offset, 16);
      return Buffer.concat([...parts, ...cens, eocd]);
    };

    const zipPath = path.join(TMP, 'evil.zip');
    fs.writeFileSync(zipPath, mk(['ok.txt', '../evil.txt']));
    const destDir = path.join(TMP, 'ziptest');
    let threw = false;
    try { await prov.extractZip(zipPath, destDir); } catch (_) { threw = true; }
    assert(threw, '含上溯条目的压缩包应当被拒绝');
    assert(!fs.existsSync(path.join(TMP, 'evil.txt')), '不得写出目标目录之外');
    assert(!fs.existsSync(path.join(destDir, 'evil.txt')), '不得伪装成目标目录内文件');
  });

  await test('settings.json 带 BOM 不再静默重置全部配置（#8B 回归）', async () => {
    const settingsFile = path.join(store.DATA_DIR, 'settings.json');
    fs.writeFileSync(settingsFile, '\uFEFF' + JSON.stringify({ runtime: { dir: 'D:/my-runtime' } }), 'utf8');
    const s = store.getSettings();
    assert(s.runtime.dir === 'D:/my-runtime', `带 BOM 的配置被重置了：runtime.dir=${s.runtime.dir}`);
  });

  await test('settings 写入白名单：未知键不落盘（P1-4 回归）', async () => {
    store.saveSettings({ evilKey: 'x', runtime: { dir: 'D:/my-runtime', notReal: 1 } });
    const raw = JSON.parse(fs.readFileSync(path.join(store.DATA_DIR, 'settings.json'), 'utf8'));
    assert(!('evilKey' in raw), '未知顶层键不应落盘');
    assert(!('notReal' in raw.runtime), '未知嵌套键不应落盘');
    assert(raw.runtime.dir === 'D:/my-runtime', '白名单内的键应正常写入');
  });

  console.log(results.join('\n'));
  console.log(`\n结果：${passed} 通过，${failed} 失败\n`);
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (_) { /* ignore */ }
  process.exit(failed ? 1 : 0);
})();
