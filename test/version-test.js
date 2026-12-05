'use strict';
/**
 * 版本比较回归（语义化版本）。
 *
 * 历史缺陷：旧实现对 `-` 后面的部分按字符串当数组元素比较，导致
 *   0.6.6-beta ↔ 0.6.6           正式版被判成更旧（预发布用户永远收不到更新）
 *   1.2.0 ↔ 1.2                 同一版本被判成有更新
 *   1.0.0+build7 ↔ 1.0.0        同一版本反复提示更新（构建元数据参与了比较）
 */
const assert = require('node:assert/strict');
const { test } = require('node:test');

const { cmpVer, splitVer, parseVer } = require('../src/core/version');

test('主版本数字按数值比较，不按字符串', () => {
  assert.equal(cmpVer('v0.3.2', '0.3.1'), 1);
  assert.equal(cmpVer('0.10.0', '0.9.9'), 1);
  assert.equal(cmpVer('1.0.0', '1.0.1'), -1);
  assert.equal(cmpVer('0.12.1', '0.12.0'), 1);
});

test('v 前缀与段数补齐不影响相等判定', () => {
  assert.equal(cmpVer('0.3.1', 'v0.3.1'), 0);
  assert.equal(cmpVer('1.2', '1.2.0'), 0);
  assert.equal(cmpVer('1.2.0.0', '1.2'), 0);
});

test('预发布版低于同号正式版', () => {
  assert.equal(cmpVer('0.6.6', '0.6.6-beta'), 1);
  assert.equal(cmpVer('0.6.6-beta', '0.6.6'), -1);
  assert.equal(cmpVer('0.12.0', '0.12.0-rc.1'), 1);
  assert.equal(cmpVer('1.0.0-alpha', '1.0.0'), -1);
});

test('预发布标记之间按语义化规则比较', () => {
  assert.equal(cmpVer('0.6.6-alpha', '0.6.6-beta'), -1);
  assert.equal(cmpVer('0.6.6-beta.2', '0.6.6-beta.10'), -1, '数字段要按数值比');
  assert.equal(cmpVer('0.6.6-beta', '0.6.6-beta.1'), -1, '缺段的一方更低');
  assert.equal(cmpVer('1.0.0-rc.1', '1.0.0-rc.1'), 0);
});

test('构建元数据（+）不参与比较', () => {
  assert.equal(cmpVer('1.0.0+build7', '1.0.0'), 0);
  assert.equal(cmpVer('1.0.0+build7', '1.0.1'), -1);
  assert.equal(splitVer('1.0.0+build7').pre, '');
});

test('splitVer / parseVer 拆分结果稳定', () => {
  assert.deepEqual(splitVer('v0.3.2-preview.1'), { nums: [0, 3, 2], pre: 'preview.1' });
  assert.deepEqual(parseVer('v0.3.2'), [0, 3, 2]);
  assert.deepEqual(parseVer(''), []);
});

test('自动更新判定：只有真正更高的版本才算有更新', () => {
  const hasUpdate = (tag, current) => cmpVer(tag, current) > 0;
  assert.equal(hasUpdate('v0.12.1', '0.12.0'), true);
  assert.equal(hasUpdate('v0.12.0', '0.12.0'), false);
  assert.equal(hasUpdate('v0.12.0-beta', '0.12.0'), false, '预发布不能覆盖正式版');
  assert.equal(hasUpdate('v0.12.0+build9', '0.12.0'), false, '构建元数据不能触发更新');
});
