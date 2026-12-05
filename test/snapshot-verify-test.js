'use strict';
/**
 * 快照保存「假成功」回归。
 *
 * emulator 在快照被禁用、写盘失败时会回
 * "Snapshots have been disabled by the user, save request is ignored."
 * 但退出码仍是 0；只看 hasSnapshot() 会把上一次的旧快照当成这次存好的，
 * 下次开机加载旧内存状态，表现为「明明存过快照，还是回到很早以前」。
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test, after } = require('node:test');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'apkstart-snap-test-'));
process.env.APPDATA = root;
process.env.XDG_DATA_HOME = root;
after(() => fs.rmSync(root, { recursive: true, force: true }));

const { EmulatorEngine } = require('../src/core/emulator');

function fixture() {
  const dir = fs.mkdtempSync(path.join(root, 'snap-'));
  const emu = new EmulatorEngine(path.join(__dirname, '..'));
  // settings 是 store 的只读视图，这里直接给开关打桩
  emu.snapshotSaveAllowed = () => true;
  emu.snapshotWorthSaving = true;
  emu._snapshotPath = () => dir;
  emu.isAlive = async () => true;
  return { dir, emu };
}

function seedSnapshot(dir) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'snapshot.pb'), Buffer.alloc(4096, 1));
  fs.writeFileSync(path.join(dir, 'ram.bin'), Buffer.alloc(2 * 1024 * 1024, 0));
}

test('命令成功但 snapshot.pb 没更新 → 按失败处理', async () => {
  const { dir, emu } = fixture();
  seedSnapshot(dir);
  let calls = 0;
  emu._saveViaAdb = async () => { calls += 1; emu._lastSnapshotOutput = 'OK'; return true; };
  assert.equal(await emu.saveSnapshotNow('adb'), false);
  assert.equal(calls, 1);
});

test('emulator 回 save request is ignored → 按失败处理', async () => {
  const { dir, emu } = fixture();
  seedSnapshot(dir);
  emu._saveViaAdb = async () => {
    emu._lastSnapshotOutput = 'KO: Snapshots have been disabled by the user, save request is ignored.';
    // 即使文件时间被改动，明确拒绝也必须判失败
    const now = new Date(Date.now() + 5000);
    fs.utimesSync(path.join(dir, 'snapshot.pb'), now, now);
    return true;
  };
  assert.equal(await emu.saveSnapshotNow('adb'), false);
});

test('snapshot.pb 真的更新过 → 判定成功', async () => {
  const { dir, emu } = fixture();
  seedSnapshot(dir);
  emu._saveViaAdb = async () => {
    emu._lastSnapshotOutput = 'OK';
    const now = new Date(Date.now() + 5000);
    fs.utimesSync(path.join(dir, 'snapshot.pb'), now, now);
    return true;
  };
  assert.equal(await emu.saveSnapshotNow('adb'), true);
});

test('首次保存（原来没有快照）写出完整文件 → 判定成功', async () => {
  const { dir, emu } = fixture();
  emu._saveViaAdb = async () => {
    emu._lastSnapshotOutput = 'OK';
    seedSnapshot(dir);
    return true;
  };
  assert.equal(await emu.saveSnapshotNow('adb'), true);
});

test('命令失败时不看文件，直接失败', async () => {
  const { dir, emu } = fixture();
  seedSnapshot(dir);
  emu._saveViaAdb = async () => false;
  assert.equal(await emu.saveSnapshotNow('adb'), false);
});

test('快照开关关闭时不再尝试保存', async () => {
  const { dir, emu } = fixture();
  seedSnapshot(dir);
  emu.snapshotSaveAllowed = () => false;
  let calls = 0;
  emu._saveViaAdb = async () => { calls += 1; return true; };
  assert.equal(await emu.saveSnapshotNow('adb'), false);
  assert.equal(calls, 0);
});
