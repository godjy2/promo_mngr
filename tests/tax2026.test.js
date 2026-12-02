// 세금 엔진 회귀 테스트: 손계산으로 확인한 정답을 고정한다. 실행: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../blog-mobile/apps/lib/tax2026.js');

test('4대보험: 월 330만원 과세분 (월급 350, 비과세 20)', () => {
  const i = T.insurance(3300000);
  assert.equal(i.np, 156750);            // 330만 × 4.75%
  assert.equal(i.hi, 118630);            // 330만 × 3.595% (10원 미만 절사)
  assert.equal(i.ei, 29700);             // 330만 × 0.9% (부동소수 오차로 29,690이 되던 버그 회귀 방지)
});

test('국민연금 기준소득월액 상·하한 (41만~659만)', () => {
  assert.equal(T.insurance(10000000).np, Math.floor(6590000 * 0.0475 / 10) * 10);
  assert.equal(T.insurance(300000).np, Math.floor(410000 * 0.0475 / 10) * 10);
});

test('근로소득공제 구간', () => {
  assert.equal(T.earnedDeduction(5e6), 3.5e6);
  assert.equal(T.earnedDeduction(15e6), 7.5e6);
  assert.equal(T.earnedDeduction(45e6), 12e6);
  assert.equal(T.earnedDeduction(1e8), 14.75e6);
  assert.equal(T.earnedDeduction(5e8), 2e7);   // 한도 2천만원
});

test('기본세율 누진공제', () => {
  assert.equal(T.rateTax(14e6), 840000);
  assert.equal(T.rateTax(50e6), 50e6 * .15 - 1.26e6);
  assert.equal(T.rateTax(88e6), 88e6 * .24 - 5.76e6);
  assert.equal(T.rateTax(0), 0);
});

test('근로소득세액공제 한도', () => {
  assert.equal(T.earnedCredit(5e6, 30e6), 740000);
  assert.equal(T.earnedCredit(5e6, 50e6), 660000);   // 3,300만~7천만: 74만에서 줄다가 66만 하한
  assert.equal(T.earnedCredit(5e6, 80e6), 500000);   // 7천만~1.2억: 66만에서 줄다가 50만 하한
  assert.equal(T.earnedCredit(1e6, 30e6), 550000);   // 산출세액 130만 이하는 55%
});

test('연금계좌 세액공제: 연봉 6천, 연금저축 300 + IRP 100 → 52.8만원 (지방세 포함)', () => {
  const s = 60e6, base = T.annualTax({ salary: s, dependents: 1 });
  const withPen = T.annualTax({ salary: s, dependents: 1, pension: 3e6, irp: 1e6 });
  assert.equal(Math.round((base.tax - withPen.tax) * 1.1), 528000);
});

test('연금계좌 한도: 연금저축 600 초과분 불인정, 합산 900 한도', () => {
  const s = 40e6;
  const a = T.annualTax({ salary: s, dependents: 1 });
  const b = T.annualTax({ salary: s, dependents: 1, pension: 9e6 });         // 600만만 인정
  const c = T.annualTax({ salary: s, dependents: 1, pension: 6e6, irp: 6e6 }); // 900만 한도
  assert.equal(Math.round(a.tax - b.tax), 6e6 * 0.15);
  assert.equal(Math.round(a.tax - c.tax), 9e6 * 0.15);
});

test('결정세액은 0 미만이 되지 않는다', () => {
  const r = T.annualTax({ salary: 20e6, dependents: 4, kids8: 3, pension: 6e6, irp: 3e6 });
  assert.equal(r.tax, 0);
});

test('월급 실수령액: 350만원(비과세 20만), 1인 — 공제 합계와 실수령 일관성', () => {
  const r = T.takeHome({ monthly: 3500000, nontax: 200000 });
  assert.equal(r.net, 3500000 - r.deduct);
  assert.equal(r.deduct, r.ins.total + r.incomeTax + r.localTax);
  assert.ok(r.incomeTax > 80000 && r.incomeTax < 160000, `소득세 ${r.incomeTax}`);
});
