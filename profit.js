'use strict';
/* CrewStack actual-cost tracker.
 * Tracks realized gross job profit separately from estimate markup.
 * Data remains in existing device-local CrewStack storage; no cloud/payments.
 */
(() => {
  const trackedStatuses = new Set(['Complete', 'Invoiced', 'Paid']);
  const roundMoney = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const fields = [
    ['hours', 'Actual total crew labor hours', '0.01'],
    ['rate', 'Actual labor cost per hour ($)', '0.01'],
    ['materials', 'Actual materials spent ($)', '0.01'],
    ['overhead', 'Actual overhead and disposal ($)', '0.01'],
    ['fees', 'Other job costs and payment fees ($)', '0.01']
  ];
  function actual(j) {
    const a = j.actualCosts;
    if (!a || !fields.every(([k]) => Number.isFinite(Number(a[k])) && Number(a[k]) >= 0)) return null;
    const labor = roundMoney(Number(a.hours) * Number(a.rate));
    const cost = roundMoney(labor + Number(a.materials) + Number(a.overhead) + Number(a.fees));
    const revenue = price(j).total; // Existing quoted/invoiced total, not actual bank receipts.
    const profit = roundMoney(revenue - cost);
    return {labor, cost, revenue, profit, margin: revenue ? (profit / revenue * 100) : 0, variance: roundMoney(cost - price(j).cost)};
  }
  const dlg = document.createElement('dialog');
  dlg.className = 'cs-profit-dialog';
  dlg.setAttribute('aria-label', 'CrewStack actual job profit');
  document.body.append(dlg);
  const style = document.createElement('style');
  style.textContent = '.cs-profit-dialog{width:min(710px,96vw);max-height:90vh;overflow:auto;border:1px solid #dbe1d8;border-radius:14px;padding:0;color:#172e29;background:#fff;box-shadow:0 24px 80px #112c2540}.cs-profit-dialog::backdrop{background:#14231fc4}.cs-profit-inner{padding:22px}.cs-profit-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}.cs-profit-head h2{margin:0;font-size:23px}.cs-profit-close{border:1px solid #dbe1d8;background:#fff;border-radius:6px;padding:6px 11px}.cs-profit-note{font-size:13px;color:#5e6d64;line-height:1.5}.cs-profit-totals{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:16px 0}.cs-profit-totals>div{background:#eef1e8;border-radius:8px;padding:12px}.cs-profit-totals small{color:#5e6d64}.cs-profit-totals strong{display:block;font-size:22px;overflow-wrap:anywhere}.cs-profit-item{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 0;border-top:1px solid #dbe1d8}.cs-profit-item b,.cs-profit-item small{display:block}.cs-profit-item small{font-size:12px;color:#5e6d64}.cs-profit-item .btn{flex-shrink:0}.cs-profit-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px;margin:16px 0}.cs-profit-fields label{display:grid;gap:6px}.cs-profit-result{padding:12px;border-radius:8px;background:#eef1e8;margin-top:12px}.cs-profit-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}.cs-profit-error{color:#912f20}@media(max-width:480px){.cs-profit-inner{padding:16px}.cs-profit-fields,.cs-profit-totals{grid-template-columns:1fr}}';
  document.head.append(style);
  function header(title) {
    return '<div class="cs-profit-head"><h2>' + esc(title) + '</h2><button type="button" class="cs-profit-close" data-cs-profit="close" aria-label="Close">×</button></div>';
  }
  function open() { if (!dlg.open) dlg.showModal(); }
  function showSummary() {
    const completed = state.jobs.filter(j => trackedStatuses.has(j.status));
    const paid = completed.filter(j => j.status === 'Paid');
    const trackedPaid = paid.filter(j => actual(j));
    const totalProfit = roundMoney(trackedPaid.reduce((n,j) => n + actual(j).profit, 0));
    const tracked = completed.filter(j => actual(j)).length;
    dlg.innerHTML = '<div class="cs-profit-inner">' + header('Actual job profit') +
      '<p class="cs-profit-note">Record the money actually spent on each completed job. Estimates and actual costs stay separate. These records are saved on this device only.</p>' +
      '<div class="cs-profit-totals"><div><small>Paid-job gross profit recorded</small><strong>' + (trackedPaid.length ? money(totalProfit) : 'Not recorded') + '</strong></div>' +
      '<div><small>Jobs with actual costs</small><strong>' + tracked + ' / ' + completed.length + '</strong></div></div>' +
      (completed.length ? completed.map(j => {
        const a = actual(j);
        return '<div class="cs-profit-item"><div><b>' + esc(j.title) + '</b><small>' + esc(j.status) + ' · Quoted price ' + money(price(j).total) +
          (a ? ' · Actual gross profit ' + money(a.profit) : ' · Actual costs not recorded') + '</small></div>' +
          '<button class="btn" type="button" data-cs-profit="edit" data-job="' + esc(j.id) + '">' + (a ? 'Update' : 'Record') + '</button></div>';
      }).join('') : '<p class="empty">No completed, invoiced or paid jobs yet. Mark a job complete to start tracking actual profit.</p>') +
      '<p class="cs-profit-note">Gross profit = quoted job price minus actual labor, materials, overhead and fees. Not tax-adjusted. Include owner labor in labor costs; being paid for work is not the same as business profit. Paid status is a manual job label, not verified bank settlement.</p></div>';
    open();
  }
  function edit(id) {
    const j = lookup('jobs', id);
    if (!j || !trackedStatuses.has(j.status)) { say('Complete the job before recording actual costs.'); return; }
    const a = j.actualCosts || {};
    dlg.innerHTML = '<div class="cs-profit-inner">' + header('Actual costs · ' + j.title) +
      '<p class="cs-profit-note">Estimate: ' + money(price(j).total) + ' quoted, ' + money(price(j).cost) + ' budgeted cost. Enter actual totals, not additional estimates. Labor hours are combined across all workers.</p>' +
      '<form id="cs-profit-form"><input type="hidden" name="id" value="' + esc(id) + '"><div class="cs-profit-fields">' +
      fields.map(([k,title,step]) => '<label>' + esc(title) + '<input type="number" name="' + k + '" min="0" step="' + step + '" required value="' + (a[k] === undefined ? (k === 'fees' ? '0' : '') : esc(a[k])) + '" placeholder="' + (k === 'hours' ? esc(j.hours) : k === 'rate' ? esc(j.rate) : k === 'materials' ? esc(j.materials) : k === 'overhead' ? esc(j.overhead) : '0') + '"></label>').join('') +
      '</div><p class="cs-profit-error" id="cs-profit-error" role="alert"></p><div class="cs-profit-foot"><button class="btn" type="button" data-cs-profit="summary">Back</button><button class="btn primary" type="submit">Save actual costs</button></div></form></div>';
    open();
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (a.dataset.act === 'profit-list') showSummary();
    if (a.dataset.act === 'profit-edit') edit(a.dataset.id);
  });
  dlg.addEventListener('click', e => {
    const b = e.target.closest('[data-cs-profit]');
    if (!b) return;
    if (b.dataset.csProfit === 'close') dlg.close();
    if (b.dataset.csProfit === 'summary') showSummary();
    if (b.dataset.csProfit === 'edit') edit(b.dataset.job);
  });
  dlg.addEventListener('submit', e => {
    if (e.target.id !== 'cs-profit-form') return;
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    const id = values.id;
    const next = structuredClone(state);
    const j = next.jobs.find(job => job.id === id);
    if (!j || !trackedStatuses.has(j.status)) return;
    const costs = {};
    for (const [k] of fields) {
      const s = String(values[k] ?? '').trim();
      const n = Number(s);
      if (!s || !Number.isFinite(n) || n < 0 || n > 99999999) {
        dlg.querySelector('#cs-profit-error').textContent = 'Enter a valid, nonnegative amount for every actual cost field.';
        return;
      }
      costs[k] = n;
    }
    costs.recordedAt = new Date().toISOString();
    j.actualCosts = costs;
    if (!persist(next)) return;
    render();
    say('Actual job costs saved on this device.');
    showSummary();
  });
})();