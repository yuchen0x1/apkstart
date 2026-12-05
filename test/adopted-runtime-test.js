'use strict';
/**
 * 接管实例的存活语义 + 扩容超时预算回归。
 *
 * 背景：为「关掉软件再打开秒进」，模拟器会留在后台，下次启动直接接管。
 * 接管来的实例没有本进程 spawn 句柄，`running()` 永远是 false，而快照保存、
 * 空闲回收等后台动作都以它为闸门 —— 于是「第二次打开之后」这些自愈整体失效。
 * 这里验证 isAlive()/adopted 的语义，以及 running() 不被悄悄改变。
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, after } = require('node:test');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'apkstart-adopt-test-'));
process.env.APPDATA = root;
process.env.XDG_DATA_HOME = root;
after(() => fs.rmSync(root, { recursive: true, force: true }));

const { EmulatorEngine } = require('../src/core/emulator');

test('接管标记：adopted 为真，但 running() 语义保持不变', () => {
  const emu = new EmulatorEngine(path.join(__dirname, '..'));
  assert.equal(emu.adopted, false);
  assert.equal(emu.running(), false);
  emu.markAdopted(5560, '127.0.0.1:5561');
  assert.equal(emu.adopted, true);
  assert.equal(emu.port, 5560, '控制台端口要跟着接管信息一起校正');
  assert.equal(emu.running(), false, 'running() 只认本进程句柄，不能被接管标记污染');
});

test('isAlive：接管实例按控制台端口响应判断，端口没了就清掉标记', async () => {
  const emu = new EmulatorEngine(path.join(__dirname, '..'));
  let alive = true;
  emu._consoleAlive = async () => alive;
  assert.equal(await emu.isAlive(), false, '没有句柄也没接管时不应报活');

  emu.markAdopted(5562, '127.0.0.1:5563');
  assert.equal(await emu.isAlive(), true);
  assert.equal(emu.adopted, true);

  alive = false;
  assert.equal(await emu.isAlive(), false);
  assert.equal(emu.adopted, false, '机器已经关了，不能再假装活着');
});

test('isAlive：本进程拉起的实例以句柄为准，不探测端口', async () => {
  const emu = new EmulatorEngine(path.join(__dirname, '..'));
  emu.proc = { pid: 4242, killed: false };
  let probed = 0;
  emu._consoleAlive = async () => { probed += 1; return false; };
  assert.equal(await emu.isAlive(), true);
  assert.equal(probed, 0);
});

test('resize2fs 超时预算随镜像大小放宽，并有上下限', () => {
  const f = EmulatorEngine.resizeTimeoutFor;
  assert.equal(f(0), 180000, '取不到大小时按 3 分钟下限');
  assert.equal(f(4096), 180000, '4GB 仍在 3 分钟下限内');
  assert.equal(f(65536), 1092267, '约 1 秒 / 60MB');
  assert.equal(f(1024 * 1024), 1800000, '上限 30 分钟，不能被 1TB 撑爆');
  assert.ok(f(65536) > 180000, '几十 GB 扩容必须比老的固定 180s 宽');
});
