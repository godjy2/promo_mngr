/* 2026년 귀속 근로소득세 간이 계산 엔진 (단위: 원). 참고용 단순 모형. */
(function (g) {
  const R = {
    np: 0.0475, npMin: 410000, npMax: 6590000,   // 국민연금 근로자 4.75%, 기준소득월액 41만~659만 (2026.7~)
    hi: 0.03595,                                  // 건강보험 근로자 3.595% (7.19%의 절반)
    ltc: 0.9448 / 7.19,                           // 장기요양 = 건강보험료 × 13.14%
    ei: 0.009,                                    // 고용보험 근로자 0.9%
    person: 1500000,                              // 기본공제 1인당 150만원
    childCredit: [250000, 300000, 400000],        // 8세 이상 자녀 첫째 25만, 둘째 30만, 셋째 이상 40만
    stdCredit: 130000,                            // 표준세액공제
    local: 0.1,                                   // 지방소득세
  };
  const floor10 = v => Math.floor(Math.round(v * 100) / 1000) * 10;   // 부동소수 오차(29,699.999…) 보정 후 10원 미만 절사

  function insurance(monthlyTaxable) {
    const npBase = Math.min(Math.max(monthlyTaxable, R.npMin), R.npMax);
    const np = floor10(npBase * R.np);
    const hi = floor10(monthlyTaxable * R.hi);
    const ltc = floor10(hi * R.ltc);
    const ei = floor10(monthlyTaxable * R.ei);
    return { np, hi, ltc, ei, total: np + hi + ltc + ei };
  }

  function earnedDeduction(s) {          // 근로소득공제
    let d;
    if (s <= 5e6) d = s * 0.7;
    else if (s <= 15e6) d = 3.5e6 + (s - 5e6) * 0.4;
    else if (s <= 45e6) d = 7.5e6 + (s - 15e6) * 0.15;
    else if (s <= 1e8) d = 12e6 + (s - 45e6) * 0.05;
    else d = 14.75e6 + (s - 1e8) * 0.02;
    return Math.min(d, 2e7);
  }

  function rateTax(base) {               // 종합소득세 기본세율
    const B = [[14e6, .06, 0], [50e6, .15, 1.26e6], [88e6, .24, 5.76e6], [150e6, .35, 15.44e6],
               [300e6, .38, 19.94e6], [500e6, .40, 25.94e6], [1e9, .42, 35.94e6], [Infinity, .45, 65.94e6]];
    if (base <= 0) return 0;
    for (const [lim, r, q] of B) if (base <= lim) return base * r - q;
  }

  function earnedCredit(calcTax, s) {    // 근로소득세액공제와 한도
    const c = calcTax <= 1.3e6 ? calcTax * 0.55 : 715000 + (calcTax - 1.3e6) * 0.3;
    let lim;
    if (s <= 33e6) lim = 740000;
    else if (s <= 70e6) lim = Math.max(740000 - (s - 33e6) * 0.008, 660000);
    else if (s <= 120e6) lim = Math.max(660000 - (s - 70e6) * 0.5, 500000);
    else lim = Math.max(500000 - (s - 120e6) * 0.5, 200000);
    return Math.min(c, lim);
  }

  function childCredit(n) {
    let t = 0; for (let i = 0; i < n; i++) t += R.childCredit[Math.min(i, 2)]; return t;
  }

  /* 연간 결정세액. o: {salary(연 총급여), dependents(본인 포함 기본공제 인원), kids8(8세 이상 자녀 수),
     insAnnual(연 4대보험 근로자 부담), credit, debit(체크·현금영수증), pension(연금저축), irp,
     protIns(보장성보험), medical(의료비)} */
  function annualTax(o) {
    const s = o.salary;
    const ins = o.insAnnual || 0;
    const np = o.npAnnual || 0;
    const otherIns = ins - np;                         // 건강·장기요양·고용 = 특별소득공제
    const earned = s - earnedDeduction(s);
    const personal = R.person * Math.max(1, o.dependents || 1);
    // 신용카드 등 소득공제 (전통시장·대중교통 추가공제, 자녀 수에 따른 한도 확대는 반영하지 않음 = 보수적)
    const card = (o.credit || 0), deb = (o.debit || 0), thr = s * 0.25;
    let cardDed = 0;
    if (card + deb > thr) {
      const cUsed = Math.min(card, thr), dUsed = thr - cUsed;
      cardDed = (card - cUsed) * 0.15 + (deb - dUsed) * 0.30;
      cardDed = Math.min(cardDed, s <= 7e7 ? 3e6 : 2.5e6);
    }
    function run(itemized) {
      const base = Math.max(0, earned - personal - np - (itemized ? otherIns : 0) - cardDed);
      const calc = rateTax(base);
      let credits = earnedCredit(calc, s) + childCredit(o.kids8 || 0);
      const rate = s <= 55e6 ? 0.15 : 0.12;                 // 연금계좌 (국세분)
      const pen = Math.min(Math.min(o.pension || 0, 6e6) + (o.irp || 0), 9e6);
      credits += pen * rate;
      if (itemized) {
        credits += Math.min(o.protIns || 0, 1e6) * 0.12;
        credits += Math.min(Math.max(0, (o.medical || 0) - s * 0.03), 7e6) * 0.15;
      } else credits += R.stdCredit;
      const tax = Math.max(0, calc - credits);
      return { base, calc, tax };
    }
    const a = run(true), b = run(false);
    const best = a.tax <= b.tax ? { ...a, method: '특별공제' } : { ...b, method: '표준세액공제' };
    best.local = Math.floor(best.tax * R.local);
    best.total = Math.floor(best.tax) + best.local;
    best.cardDed = cardDed;
    return best;
  }

  /* 월급 실수령액. monthly: 세전 월급, nontax: 월 비과세(식대 등) */
  function takeHome({ monthly, nontax = 200000, dependents = 1, kids8 = 0 }) {
    const taxable = Math.max(0, monthly - nontax);
    const ins = insurance(taxable);
    const yearly = annualTax({ salary: taxable * 12, dependents, kids8,
      insAnnual: ins.total * 12, npAnnual: ins.np * 12 });
    const incomeTax = floor10(yearly.tax / 12);
    const localTax = floor10(incomeTax * R.local);
    const deduct = ins.total + incomeTax + localTax;
    return { ins, incomeTax, localTax, deduct, net: monthly - deduct };
  }

  g.Tax2026 = { R, insurance, earnedDeduction, rateTax, earnedCredit, annualTax, takeHome };
  if (typeof module !== 'undefined') module.exports = g.Tax2026;
})(typeof window !== 'undefined' ? window : globalThis);
