'use strict';
/**
 * 版本号比较。独立成模块，避免 updater ↔ sources 互相 require 形成循环依赖。
 *
 * 按语义化版本处理，而不是把 `-` 后面的字符当成数组里的一个元素直接比字符串：
 *
 *   v0.3.2            → 数字 [0,3,2]，预发布标记 ''
 *   0.3.2-preview.1   → 数字 [0,3,2]，预发布标记 'preview.1'
 *   1.0.0+build7      → 数字 [1,0,0]，预发布标记 ''（`+` 后是构建元数据，不参与比较）
 *
 * 旧实现把 `-` 之后的部分当成一个数组元素比字符串，于是：
 *   cmpVer('0.6.6', '0.6.6-beta')  → 1（认为正式版更旧）
 *   cmpVer('1.2', '1.2.0')         → -1（同一版本被判成有更新）
 *   cmpVer('1.0.0+build7','1.0.0') → 1（同一版本反复提示更新）
 * 前两条会让装了预发布版的用户永远收不到正式版，第三条会让用户陷入更新循环。
 */

/** 拆成「主版本数字」和「预发布标记」 */
function splitVer(v) {
  const s = String(v == null ? '' : v).trim().replace(/^v/i, '');
  const noBuild = s.split('+')[0];
  const dash = noBuild.indexOf('-');
  const core = dash >= 0 ? noBuild.slice(0, dash) : noBuild;
  const pre = dash >= 0 ? noBuild.slice(dash + 1) : '';
  const nums = core
    .split(/[._]/)
    .map((x) => (/^\d+$/.test(x) ? Number(x) : NaN))
    .filter((n) => Number.isFinite(n));
  return { nums, pre };
}

/** 只为兼容旧调用方：返回主版本数字数组 */
function parseVer(v) {
  return splitVer(v).nums;
}

/**
 * 比较两个预发布标记（语义化版本 11 条）：
 * 逐段比；纯数字段按数值比，数字段低于字母段；缺段的一方更低。
 */
function cmpPre(a, b) {
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  const A = String(a).split('.');
  const B = String(b).split('.');
  const n = Math.max(A.length, B.length);
  for (let i = 0; i < n; i += 1) {
    const x = A[i];
    const y = B[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny) {
      const d = Number(x) - Number(y);
      if (d !== 0) return d < 0 ? -1 : 1;
      continue;
    }
    if (nx !== ny) return nx ? -1 : 1;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** a>b 返回 1，a<b 返回 -1，相等 0 */
function cmpVer(a, b) {
  const A = splitVer(a);
  const B = splitVer(b);
  const n = Math.max(A.nums.length, B.nums.length);
  for (let i = 0; i < n; i += 1) {
    const x = A.nums[i] || 0; // 缺失的段按 0 补齐：1.2 == 1.2.0
    const y = B.nums[i] || 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  // 主版本相同：没有预发布标记的更高（0.6.6-beta < 0.6.6）
  return cmpPre(A.pre, B.pre);
}

module.exports = { parseVer, splitVer, cmpPre, cmpVer };
