// Mô-đun hiệu chỉnh và phân bổ — bản JavaScript, cùng logic với notebook Thực tập phần 8.3
(function (root) {
  const R_DEFAULT = 0.9076;
  function hasAd(r) { return (r.ch != null) ? Number(r.ch) !== 1 : !String(r.ad).startsWith('1.'); }
  // Công thức (4.3)
  function estimatePi(rows, o) {
    const rhoBase = o.rhoBase || 0.65;
    return rows.map(r => {
      const ad = hasAd(r);
      const rr = o.useR === false ? 1 : (r.r == null || isNaN(r.r) ? R_DEFAULT : r.r);
      const mult = ad ? o.kappa * o.q : 1;
      const gross = r.inc_rev - r.cogs * o.rho / rhoBase;
      const cost = ad ? (o.c == null ? r.adcost : o.c) * o.k : 0;
      return Object.assign({}, r, { has_ad: ad, pi: rr * mult * gross - cost, ad_cost_eff: cost, rr });
    });
  }
  // Thuật toán tham lam (Mục 4.6.2), có quay về phương án rẻ hơn khi hết ngân sách
  function greedy(d, N, B, W, depths, inv, unknown) {
    d.forEach(r => {
      r.pick = false; r.why = null;
      const v = inv[r.sku];
      if (r.weeks < W) r.why = `Chỉ ${r.weeks} tuần đo (< ${W})`;
      else if (depths && !depths.has(String(r.depth))) r.why = 'Mức giảm không được phép';
      else if (r.lift_qty <= 0) r.why = 'Không bán cao hơn mức nền';
      else if (r.pi <= 0) r.why = 'Lợi nhuận gia tăng ước lượng âm';
      else if (v && v.commit > v.stock) r.why = `R4 – cam kết ${v.commit} > tồn ${v.stock}`;
      else if (!v && unknown === 'exclude') r.why = 'Chưa có dữ liệu tồn kho';
    });
    // sắp xếp ổn định theo π giảm dần (như pandas sort_values), nhóm theo SKU theo thứ tự xuất hiện
    const ok = d.map((r, i) => [r, i]).filter(x => x[0].why == null)
      .sort((a, b) => (b[0].pi - a[0].pi) || (a[1] - b[1])).map(x => x[0]);
    const groups = new Map();
    ok.forEach(r => { if (!groups.has(r.sku)) groups.set(r.sku, []); groups.get(r.sku).push(r); });
    let used = 0, spent = 0;
    for (const [, opts] of groups) {
      if (used >= N) { opts.forEach(r => r.why = 'R2 – hết suất'); continue; }
      const pick = opts.find(r => spent + r.ad_cost_eff <= B + 1e-9);
      if (!pick) { opts.forEach(r => r.why = 'R3 – vượt ngân sách quảng cáo'); continue; }
      pick.pick = true; used++; spent += pick.ad_cost_eff;
      pick.why = opts[0] === pick ? 'Lợi nhuận gia tăng ước lượng cao nhất trong các phương án của sản phẩm'
                                   : 'Phương án tốt nhất còn vừa ngân sách quảng cáo';
      opts.forEach(r => { if (r !== pick) r.why = r.pi <= pick.pi ? 'R1 – sản phẩm đã có phương án được chọn' : 'R3 – phương án lợi nhuận cao hơn vượt ngân sách'; });
    }
    return { used, spent, total: d.filter(r => r.pick).reduce((s, r) => s + r.pi, 0) };
  }
  function checkConstraints(d, N, B, inv) {
    const p = d.filter(r => r.pick), skus = p.map(r => r.sku);
    return { R1: new Set(skus).size === skus.length, R2: p.length <= N,
      R3: p.reduce((s, r) => s + r.ad_cost_eff, 0) <= B + 1e-6,
      R4: p.every(r => !inv[r.sku] || inv[r.sku].commit <= inv[r.sku].stock) };
  }
  const api = { estimatePi, greedy, checkConstraints, hasAd };
  if (typeof module !== 'undefined') module.exports = api; else root.Alloc = api;
})(this);
