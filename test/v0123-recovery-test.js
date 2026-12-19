'use strict';
// 0.12.3 回归：ADB 开机恢复 / JNI 误诊 / ZIP 解压声明上限 / WinAgent 回环 token。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const { EventEmitter } = require('node:events');
const test = require('node:test');
const { friendlyLaunchError, isTransientBootStateError } = require('../src/core/adb');
const { ZipArchive, ZipFile, crc32 } = require('../src/core/zip');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'apkstart-v0123-'));
process.on('exit', () => { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (_) { /* ignore */ } });

function buildZip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const item of entries) {
    const name = Buffer.from(item.name, 'utf8');
    const data = Buffer.isBuffer(item.data) ? item.data : Buffer.from(String(item.data), 'utf8');
    const raw = item.method === 8 ? zlib.deflateRawSync(data) : data;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(item.method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(raw.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    locals.push(local, name, raw);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(item.method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(raw.length, 20);
    central.writeUInt32LE(item.declaredSize == null ? data.length : item.declaredSize, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += local.length + name.length + raw.length;
  }
  const directory = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(directory.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, eocd]);
}

test('JNI 缺实现文案不误报缺少设备原生库或自动切镜像', () => {
  const text = friendlyLaunchError(
    'java.lang.UnsatisfiedLinkError: No implementation found for void com.netease.nis.wrapper.MyJni.load(java.lang.Object)',
    'com.example.game',
  );
  assert.match(text, /No implementation found/);
  assert.match(text, /不是缺少设备原生库/);
  assert.match(text, /ARM 翻译层/);
  assert.doesNotMatch(text, /会自动切换/);
  assert.match(text, /不是缺少设备原生库/);
  const arm = friendlyLaunchError('F DEBUG: DoBadTrampoline libndk_translation SIGABRT', 'com.example.game');
  assert.doesNotMatch(arm, /会自动切换/);
  assert.match(arm, /不会自动清空数据/);
});

test('开机早期 device offline / not found 属于瞬时状态，unauthorized 不算', () => {
  for (const raw of [
    'adb.exe: device offline',
    'error: device offline',
    "adb.exe: device 'emulator-5554' offline",
    "adb.exe: device 'emulator-5554' not found",
    'error: no devices/emulators found',
  ]) assert.equal(isTransientBootStateError(raw), true, raw);
  for (const raw of [
    'adb.exe: device unauthorized',
    'adb: device \'emulator-5554\' unauthorized',
    'error: closed',
    'Connection refused',
    '',
  ]) assert.equal(isTransientBootStateError(raw), false, raw);
});

test('ZIP 读取拒绝解压大小与中央目录声明不符的条目', () => {
  const bytes = buildZip([{ name: 'a.txt', data: '0123456789', method: 0, declaredSize: 1000 }]);
  const mem = new ZipArchive(bytes);
  assert.throws(() => mem.read('a.txt'), /解压大小与声明不符/);
  const filePath = path.join(TMP, 'size-mismatch.zip');
  fs.writeFileSync(filePath, bytes);
  const file = new ZipFile(filePath);
  try {
    assert.throws(() => file.read('a.txt'), /解压大小与声明不符/);
  } finally {
    file.close();
  }
});

test('ZIP 解压炸弹在同步 inflate 与流式 pipeTo 都被声明上限中止', async () => {
  const bomb = Buffer.alloc(2 * 1024 * 1024, 0x41);
  const bytes = buildZip([{ name: 'bomb.bin', data: bomb, method: 8, declaredSize: 64 }]);
  const mem = new ZipArchive(bytes);
  assert.throws(() => mem.read('bomb.bin'), /超过声明或安全上限/);
  const filePath = path.join(TMP, 'bomb.zip');
  fs.writeFileSync(filePath, bytes);
  const file = new ZipFile(filePath);
  const target = path.join(TMP, 'bomb.out');
  const output = fs.createWriteStream(target);
  try {
    await assert.rejects(file.pipeTo('bomb.bin', output, { verify: true }), /超过声明或安全上限/);
    assert.equal(output.closed, true);
    assert(fs.statSync(target).size < bomb.length, '不得写出完整解压内容');
  } finally {
    file.close();
  }
});

test('ZIP 合法 deflate 条目仍可读取（上限不是误伤）', () => {
  const data = Buffer.from('hello apkstart '.repeat(200));
  const bytes = buildZip([{ name: 'ok.txt', data, method: 8 }]);
  const mem = new ZipArchive(bytes);
  assert.deepEqual(mem.read('ok.txt'), data);
  const filePath = path.join(TMP, 'ok.zip');
  fs.writeFileSync(filePath, bytes);
  const file = new ZipFile(filePath);
  try {
    assert.deepEqual(file.read('ok.txt'), data);
  } finally {
    file.close();
  }
});

function agentHarness() {
  const core = path.join(__dirname, '..', 'src', 'core');
  const source = fs.readFileSync(path.join(core, 'agent.js'), 'utf8');
  const writes = [];
  const spawned = [];
  const proc = new EventEmitter();
  proc.stdout = new EventEmitter();
  proc.stderr = new EventEmitter();
  proc.kill = () => {};
  const sock = new EventEmitter();
  sock.setEncoding = () => {};
  sock.setNoDelay = () => {};
  sock.write = (text) => { writes.push(text); return true; };
  sock.end = () => {};
  sock.destroy = () => {};
  const dependencies = {
    child_process: {
      spawn(exe, args, options) {
        spawned.push({ exe, args, options });
        queueMicrotask(() => proc.stdout.emit('data', 'PORT=45678\n'));
        return proc;
      },
    },
    net: {
      connect(options, callback) {
        queueMicrotask(() => callback?.());
        return sock;
      },
    },
    fs: { existsSync: () => true },
    path,
    crypto: require('crypto'),
    events: { EventEmitter },
    './process-owner': { emulatorScopes: (list) => list },
  };
  const module = { exports: {} };
  vm.runInNewContext(source, {
    __dirname: core,
    module,
    exports: module.exports,
    require(name) {
      assert(Object.hasOwn(dependencies, name), `unmocked dependency ${name}`);
      return dependencies[name];
    },
    process: { platform: 'win32' },
    Buffer,
    console,
    setTimeout(fn, ms, ...args) {
      const timer = setTimeout(fn, ms, ...args);
      // 仅 ensure 的 15 秒兜底计时器在就绪后不会被清理；unref 防止拖住测试进程退出。
      if (ms >= 10000) timer.unref?.();
      return timer;
    },
    clearTimeout,
    queueMicrotask,
  }, { filename: 'agent.js' });
  return { WinAgent: module.exports.WinAgent, writes, spawned, proc, sock };
}

const tick = () => new Promise((resolve) => setImmediate(resolve));

test('WinAgent 启动参数携带随机回环 token，且每条请求与关闭钩子都带 token', async (t) => {
  const h = agentHarness();
  const agent = new h.WinAgent();
  t.after(() => { try { agent.dispose(); } catch (_) { /* ignore */ } });
  await agent.ensure();
  assert.equal(h.spawned.length, 1);
  assert.deepEqual([...h.spawned[0].args].slice(-4), ['-Port', '0', '-Token', agent.token]);
  assert.match(agent.token, /^[0-9a-f]{32}$/);
  const pending = agent.call({ cmd: 'fit', x: 1, y: 2, w: 3, h: 4 }, 200);
  await tick();
  assert.equal(h.writes.length, 1);
  const sent = JSON.parse(h.writes[0].trim());
  assert.equal(sent.cmd, 'fit');
  assert.equal(sent.token, agent.token);
  h.sock.emit('data', `${JSON.stringify({ ok: true })}\n`);
  assert.equal((await pending).ok, true);
  agent.hooked = true;
  agent.dispose();
  const close = JSON.parse(h.writes.at(-1).trim());
  assert.deepEqual(close, { cmd: 'hook', on: 0, token: agent.token });
});

test('WinAgent 调用超时从 pending 移除，不再吞掉后续响应', async (t) => {
  const h = agentHarness();
  const agent = new h.WinAgent();
  t.after(() => { try { agent.dispose(); } catch (_) { /* ignore */ } });
  await agent.ensure();
  let timeoutError;
  const slow = agent.call({ cmd: 'slow' }, 20).catch((error) => { timeoutError = error; });
  await tick();
  assert.equal(agent.pending.length, 1);
  await slow;
  assert.match(timeoutError.message, /超时/);
  assert.equal(agent.pending.length, 0, '超时条目必须从 FIFO 队列移除');
  const next = agent.call({ cmd: 'next' }, 500);
  await tick();
  assert.equal(agent.pending.length, 1);
  h.sock.emit('data', `${JSON.stringify({ ok: true, cmd: 'next' })}\n`);
  assert.equal((await next).cmd, 'next');
});

test('窗口代理脚本校验 token：缺少或空 token 一律拒绝并回 unauthorized', () => {
  const ps1 = fs.readFileSync(path.join(__dirname, '..', 'src', 'core', 'win', 'agent.ps1'), 'utf8');
  assert(ps1.includes('if (expectedToken.Length == 0 || S(line, "token") != expectedToken)'));
  assert(ps1.includes('Reply(sock, "{\\"ok\\":false,\\"error\\":\\"unauthorized\\"}");'));
  assert(ps1.includes('[ApkAgent]::Serve($Port, $Token)'));
});
