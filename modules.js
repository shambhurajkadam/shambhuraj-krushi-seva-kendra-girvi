// Shambhuraj Krushi Seva Kendra — advanced modules
// Purchases, suppliers, expenses, reports, stock batches, ledgers, offline queue,
// staff, offers & farming alerts, weather, account. Loaded after index.html's main script.
{
const K = window.KSK;
const { S, sb, $, esc, inr, r2, today, uuid, can, msg, friendly, VIEWS, route_, store, SHOP_WA } = K;
const isNetErr = (e) => /Failed to fetch|NetworkError|Load failed|network/i.test((e && (e.message || String(e))) || '');
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };
const fyStart = () => { const d = new Date(); return ymd(new Date(d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1, 3, 1)); };
const fmtDate = (s) => { if (!s) return ''; const d = new Date(s.length <= 10 ? s + 'T00:00:00' : s); return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); };
const head = (title, right = '') => `<div class="row between"><h1 style="font-size:28px">${title}</h1><div class="row">${right}</div></div>`;
const denied = (app) => { app.innerHTML = `<div class="wrap">${msg('warn', 'This section is not enabled for your account. Ask the owner.')}</div>`; };

// extra styles for the new screens
const st = document.createElement('style');
st.textContent = `
.tabs{display:flex;gap:6px;flex-wrap:wrap}
.tabs button{border:1px solid #C9D6C6;background:#fff;border-radius:999px;padding:6px 14px;font-weight:600;cursor:pointer;min-height:38px}
.tabs button.on{background:var(--forest);color:#fff;border-color:var(--forest)}
.chart{position:relative;height:260px}
.chart svg{position:absolute;inset:0;width:100%;height:100%}
.chart text{font:12px Mukta,system-ui,sans-serif;fill:#4F6B57}
.wx{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.wx b.t{font-size:40px;font-weight:800;line-height:1;color:var(--forest)}
.wxd{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;width:100%}
.wxd div{background:#F4F7F1;border-radius:12px;padding:8px;text-align:center;font-size:13px}
.offer{border-left:0;background:linear-gradient(0deg,#fff,#fff);}
.offer .k{display:inline-block;font-size:12px;font-weight:700;border-radius:999px;padding:2px 10px;background:var(--warnbg);color:var(--warn)}
.offer .k.farming_alert{background:#E8EEF9;color:#1E4C9A}.offer .k.new_product{background:#E3F3E2;color:#0B6B1F}
.st{font-size:12px;font-weight:700;border-radius:999px;padding:2px 10px;white-space:nowrap}
.st.pending,.st.retry{background:var(--warnbg);color:var(--warn)}.st.synced{background:#E3F3E2;color:#0B6B1F}
.st.failed{background:#FDE8E8;color:#9B1C1C}.st.conflict{background:#E8EEF9;color:#1E4C9A}
.exp{color:#9B1C1C;font-weight:700}.soon{color:var(--warn);font-weight:700}
@media(max-width:760px){.top .wrap{gap:8px}.nav{flex-wrap:nowrap;overflow-x:auto;width:100%;order:3;scrollbar-width:none;padding-bottom:2px}.nav::-webkit-scrollbar{display:none}.nav a,.nav button{white-space:nowrap;flex:none}}
.pline input,.pline select{width:100%;border:1px solid #C9D6C6;border-radius:8px;padding:6px 8px;font-size:15px;min-width:70px}
`;
document.head.appendChild(st);

// ---------- CSV / Excel export ----------
function downloadCSV(name, rows) {
  const csv = '﻿' + rows.map((r) => r.map((v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// ---------- bar chart (SVG, sized to its box) ----------
function niceMax(v) { if (v <= 0) return 100; const p = 10 ** Math.floor(Math.log10(v)); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
function barChart(el, data, opts = {}) {
  const draw = () => {
    const W = el.clientWidth || 600, H = el.clientHeight || 260, pl = 64, pr = 8, pt = 14, pb = 30;
    const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
    const n = Math.max(1, data.length), bw = (W - pl - pr) / n;
    const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    const short = (v) => v >= 1e5 ? (v / 1e5).toFixed(v >= 1e6 ? 0 : 1) + 'L' : v >= 1e3 ? (v / 1e3).toFixed(v % 1e3 ? 1 : 0) + 'k' : String(Math.round(v));
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = max * i / 4, yy = y(v); g += `<line x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}" stroke="#E3EAE1"/><text x="${pl - 8}" y="${yy + 4}" text-anchor="end">₹${short(v)}</text>`; }
    const step = Math.ceil(n / Math.max(1, Math.floor((W - pl) / 46)));
    data.forEach((d, i) => {
      const x = pl + i * bw + bw * 0.18, w = Math.max(2, bw * 0.64), yy = y(d.value);
      g += `<rect x="${x}" y="${yy}" width="${w}" height="${Math.max(0, H - pb - yy)}" rx="3" fill="${d.hi ? '#FFD700' : '#004B16'}"><title>${esc(d.label)}: ${inr(d.value)}</title></rect>`;
      if (i % step === 0) g += `<text x="${x + w / 2}" y="${H - 10}" text-anchor="middle">${esc(d.short || d.label)}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || 'Chart')}">${g}</svg>`;
  };
  draw();
  const ro = new ResizeObserver(draw); ro.observe(el);
}
async function dailySeries(from, to) {
  const { data, error } = await sb.rpc('report_sales_by', { p_dim: 'day', p_from: from, p_to: to });
  if (error) throw error;
  const map = Object.fromEntries((data || []).map((r) => [r.label, Number(r.sales)]));
  const out = []; const d = new Date(from + 'T00:00:00'), end = new Date(to + 'T00:00:00');
  while (d <= end) { const k = ymd(d); out.push({ label: k, short: d.getDate() + '/' + (d.getMonth() + 1), value: map[k] || 0, hi: k === today() }); d.setDate(d.getDate() + 1); }
  return out;
}

// =====================================================================
// OFFLINE: queue bills and payments, sync automatically
// =====================================================================
const outbox = () => store.get('ksk.outbox', []);
const saveOutbox = (o) => store.set('ksk.outbox', o);
const pendingCount = () => outbox().filter((e) => e.status === 'pending' || e.status === 'retry').length;
function updatePill() {
  const el = $('#net'); if (!el) return;
  const n = pendingCount(), on = navigator.onLine;
  el.innerHTML = `<span class="dot ${on ? '' : 'off'}"></span><span>${on ? 'Online' : 'Offline'}${n ? ` · ${n} to sync` : ''}</span>`;
}
function localStock(items) {
  items.forEach((it) => { const p = S.products.find((x) => x.id === it.product_id); if (p) p.stock = Number(p.stock) - Number(it.qty); });
  store.set('ksk.products', S.products);
}
function queue(kind, payload, summary) {
  const ob = outbox();
  if (!ob.find((e) => e.id === payload.client_txn_id)) ob.push({ id: payload.client_txn_id, kind, payload: { ...payload, offline: true, billed_at: payload.billed_at || new Date().toISOString(), received_at: payload.received_at || new Date().toISOString() }, summary, status: 'pending', attempts: 0, created: Date.now() });
  saveOutbox(ob); updatePill();
}
K.postSale = async (payload, summary) => {
  if (navigator.onLine) {
    try {
      const { data, error } = await sb.rpc('post_sale', { p: payload });
      if (!error) return { data };
      if (!isNetErr(error)) return { error };
    } catch (e) { if (!isNetErr(e)) return { error: e }; }
  }
  if (!payload.device_id) return { error: { message: 'No billing counter selected.' } };
  queue('sale', payload, summary); localStock(payload.items);
  return { queued: true };
};
K.postPayment = async (payload, name) => {
  if (navigator.onLine) {
    try {
      const { data, error } = await sb.rpc('record_customer_payment', { p: payload });
      if (!error) return { data };
      if (!isNetErr(error)) return { error };
    } catch (e) { if (!isNetErr(e)) return { error: e }; }
  }
  queue('payment', payload, { customer: name, amount: payload.amount, method: payload.method });
  return { queued: true };
};
let syncing = false;
async function syncOutbox() {
  if (syncing || !navigator.onLine || !S.user) return;
  syncing = true;
  try {
    const ob = outbox();
    for (const e of ob) {
      if (e.status !== 'pending' && e.status !== 'retry') continue;
      e.attempts += 1;
      let res;
      try { res = await sb.rpc(e.kind === 'sale' ? 'post_sale' : 'record_customer_payment', { p: e.payload }); } catch (err) { res = { error: err }; }
      if (!res.error) {
        e.status = res.data?.status === 'conflict' ? 'conflict' : 'synced';
        e.result = res.data; e.syncedAt = Date.now(); e.error = null;
      } else if (isNetErr(res.error)) { e.attempts -= 1; saveOutbox(ob); break; }
      else {
        e.error = friendly(res.error);
        e.status = e.attempts >= 5 ? 'failed' : 'retry';
        if (e.status === 'failed') { try { await sb.rpc('log_sync_failure', { p_client_txn_id: e.id, p_device_id: e.payload.device_id || null, p_kind: e.kind, p_error: e.error, p_payload: e.payload, p_attempt: e.attempts }); } catch {} }
      }
      saveOutbox(ob);
    }
  } finally {
    syncing = false; updatePill();
    if (location.hash.startsWith('#sync')) route_();
  }
}
addEventListener('online', () => { updatePill(); setTimeout(syncOutbox, 1500); });
addEventListener('offline', updatePill);
setInterval(syncOutbox, 30000);

// customer search with offline cache
K.searchCustomers = async (q) => {
  const clean = q.replace(/[%_,()]/g, '');
  if (navigator.onLine) {
    try {
      const like = `%${clean}%`;
      const { data, error } = await sb.from('customer_balances').select('customer_id,name,village,mobile,credit_limit,outstanding')
        .or(`name.ilike.${like},village.ilike.${like},mobile.ilike.${like}`).limit(8);
      if (!error) return data || [];
    } catch {}
  }
  const ql = clean.toLowerCase();
  return store.get('ksk.customers', []).filter((r) => [r.name, r.village, r.mobile].some((x) => (x || '').toLowerCase().includes(ql))).slice(0, 8);
};
async function refreshCustomerCache() {
  if (!navigator.onLine || !K.isStaff()) return;
  try {
    const { data: dv } = await sb.from('devices').select('id,code,name').eq('is_active', true).order('code');
    if (dv) { store.set('ksk.devices', dv); if (!store.get('ksk.device', null) && dv[0]) store.set('ksk.device', dv[0].id); }
    if (!S.products.length) await K.loadProducts();
  } catch {}
  if (!can('customers.view')) return;
  try {
    const { data } = await sb.from('customer_balances').select('customer_id,name,village,mobile,credit_limit,outstanding').order('name').limit(3000);
    if (data) store.set('ksk.customers', data);
  } catch {}
}

VIEWS.sync = async (app) => {
  const ob = outbox().slice().reverse();
  const label = { pending: 'Waiting', retry: 'Retrying', synced: 'Synced', failed: 'Failed', conflict: 'Synced · stock check' };
  app.innerHTML = `<div class="wrap stack">${head('Sync status', `<button class="btn sm" type="button" id="syncNow" ${navigator.onLine ? '' : 'disabled'}>Sync now</button><button class="btn line sm" type="button" id="retryF">Retry failed</button><button class="btn line sm" type="button" id="clrS">Clear synced</button>`)}
    <p class="muted" style="margin:0">Bills and payments made without internet are saved on this device and sent automatically when the internet returns. Nothing is deleted until it is synced.</p>
    ${navigator.onLine ? '' : msg('warn', 'You are offline. Saved items will sync when the internet returns.')}
    <div class="card scroll" style="padding:0"><table><thead><tr><th>Time</th><th>Type</th><th>Customer</th><th class="n">Amount</th><th>Status</th><th>Details</th></tr></thead><tbody>
    ${ob.length ? ob.map((e) => `<tr><td>${esc(new Date(e.created).toLocaleString('en-IN'))}</td><td>${e.kind === 'sale' ? 'Bill' : 'Payment'}</td><td>${esc(e.summary?.customer || 'Walk-in')}</td>
      <td class="n">${inr(e.kind === 'sale' ? e.summary?.grand : e.summary?.amount)}</td><td><span class="st ${e.status}">${label[e.status] || e.status}</span></td>
      <td class="small">${e.result?.invoice_no ? `<a href="#invoice/${esc(e.result.sale_id)}">${esc(e.result.invoice_no)}</a>` : ''}${e.kind === 'sale' && !e.result ? `<a href="#queued/${esc(e.id)}">View slip</a>` : ''}${e.error ? `<div class="exp">${esc(e.error)}</div>` : ''}${e.status === 'conflict' ? '<div>Sold more than recorded stock — owner was notified.</div>' : ''}</td></tr>`).join('')
      : '<tr><td colspan="6" class="empty">Nothing waiting. Everything is synced.</td></tr>'}
    </tbody></table></div></div>`;
  $('#syncNow').onclick = () => syncOutbox();
  $('#retryF').onclick = () => { const o = outbox(); o.forEach((e) => { if (e.status === 'failed') { e.status = 'retry'; e.attempts = 0; } }); saveOutbox(o); syncOutbox(); route_(); };
  $('#clrS').onclick = () => { saveOutbox(outbox().filter((e) => e.status !== 'synced' && e.status !== 'conflict')); route_(); };
};
VIEWS.queued = async (app) => {
  const id = location.hash.split('/')[1];
  const e = outbox().find((x) => x.id === id);
  if (!e) { app.innerHTML = `<div class="wrap">${msg('warn', 'This bill is no longer in the queue. See Bills.')}</div>`; return; }
  if (e.result?.sale_id) { location.hash = '#invoice/' + e.result.sale_id; return; }
  const s = e.summary;
  app.innerHTML = `<div class="wrap stack"><div class="row noprint"><a class="btn line sm" href="#billing">+ Next bill</a><button class="btn sm" type="button" id="pr">Print</button><a class="btn line sm" href="#sync">Sync status</a></div>
    ${msg('warn', 'Saved offline. The invoice number is given when this syncs.')}
    <div class="invoice"><h1 style="font-size:22px">शंभुराज कृषीसेवा केंद्र</h1><div>Girvi · WhatsApp +91 85520 11297</div>
    <p><b>Provisional bill</b> · ${esc(new Date(e.created).toLocaleString('en-IN'))} · ${esc(s.customer || 'Walk-in customer')}</p>
    <div class="scroll"><table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">Amount</th></tr></thead><tbody>
    ${s.items.map((i) => `<tr><td>${esc(i.name)}</td><td class="n">${i.qty} ${esc(i.unit)}</td><td class="n">${inr(i.price, 2)}</td><td class="n">${inr(i.total, 2)}</td></tr>`).join('')}</tbody></table></div>
    <div class="totals" style="margin-left:auto;max-width:300px;margin-top:10px"><div><span>Taxable</span><span>${inr(s.taxable, 2)}</span></div><div><span>GST</span><span>${inr(s.tax, 2)}</span></div>
    <div style="font-weight:800;font-size:18px"><span>Total</span><span>${inr(s.grand)}</span></div><div><span>Paid</span><span>${inr(s.paid)}</span></div>${s.credit ? `<div><span>Credit</span><span>${inr(s.credit)}</span></div>` : ''}</div></div></div>`;
  $('#pr').onclick = () => window.print();
};

// =====================================================================
// DASHBOARD chart + HOME extras (weather, offers)
// =====================================================================
K.afterDashboard = async () => {
  const dash = $('#dash'); if (!dash || !can('reports.view')) return;
  const sec = document.createElement('section');
  sec.className = 'card stack'; sec.style.marginTop = '16px';
  sec.innerHTML = `<div class="row between"><h2 style="font-size:20px">Sales, last 14 days</h2><a class="btn line sm" href="#reports">Full reports</a></div><div class="chart" id="dchart"><div class="empty">Loading…</div></div>`;
  dash.appendChild(sec);
  try {
    const series = await dailySeries(daysAgo(13), today());
    if (!series.some((d) => d.value > 0)) { $('#dchart').innerHTML = '<div class="empty">The chart fills in from your first bill.</div>'; return; }
    barChart($('#dchart'), series, { label: 'Daily sales' });
  } catch { $('#dchart').innerHTML = '<div class="empty">Chart needs internet.</div>'; }
};

const WMO = (c) => c === 0 ? ['☀', 'निरभ्र', 'Clear'] : c <= 3 ? ['⛅', 'अंशतः ढगाळ', 'Partly cloudy'] : c <= 48 ? ['🌫', 'धुके', 'Fog'] : c <= 57 ? ['🌦', 'रिमझिम', 'Drizzle'] : c <= 67 ? ['🌧', 'पाऊस', 'Rain'] : c <= 77 ? ['❄', 'गारा', 'Hail/snow'] : c <= 82 ? ['🌧', 'सरी', 'Showers'] : ['⛈', 'वादळी पाऊस', 'Thunderstorm'];
K.afterHome = async () => {
  const box = $('#extras'); if (!box) return;
  const mr = S.lang === 'mr';
  if (!K.isStaff() && !$('#chatFab')) {
    const f = document.createElement('a');
    f.id = 'chatFab'; f.href = '#chat';
    f.setAttribute('aria-label', mr ? 'दुकानाशी चॅट करा' : 'Chat with the shop');
    f.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14.5h4"/></svg><span>${mr ? 'चॅट करा' : 'Chat'}</span>`;
    document.body.appendChild(f);
  }
  box.innerHTML = `<div class="card stack" id="wx"><h2 style="font-size:20px">${mr ? 'हवामान · गिरवी परिसर' : 'Weather · Girvi area'}</h2><div class="muted">${mr ? 'लोड होत आहे…' : 'Loading…'}</div></div><div id="offers" class="stack"></div>`;
  // offers & farming alerts
  try {
    const { data } = await sb.from('announcements').select('id,kind,title_en,title_mr,body_en,body_mr,expires_at').eq('is_published', true).order('published_at', { ascending: false }).limit(4);
    const kindL = { offer: mr ? 'ऑफर' : 'Offer', farming_alert: mr ? 'शेती सूचना' : 'Farming alert', new_product: mr ? 'नवीन उत्पादन' : 'New product', general: mr ? 'सूचना' : 'Notice' };
    $('#offers').innerHTML = (data || []).map((a) => `<article class="card offer stack"><span class="k ${esc(a.kind)}">${esc(kindL[a.kind] || a.kind)}</span>
      <h2 style="font-size:19px">${esc(mr ? (a.title_mr || a.title_en) : (a.title_en || a.title_mr))}</h2>
      <p style="margin:0;white-space:pre-line">${esc(mr ? (a.body_mr || a.body_en || '') : (a.body_en || a.body_mr || ''))}</p></article>`).join('');
  } catch {}
  // weather (Open-Meteo, no key)
  try {
    const lat = Number(S.settings.shop_lat) || 17.98, lng = Number(S.settings.shop_lng) || 74.43;
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=4`);
    const w = await r.json(); const c = w.current, d = w.daily; const [ic, wm, we] = WMO(c.weather_code);
    const days = d.time.map((t, i) => { const dt = new Date(t + 'T00:00:00'); return `<div><b>${i === 0 ? (mr ? 'आज' : 'Today') : dt.toLocaleDateString(mr ? 'mr-IN' : 'en-IN', { weekday: 'short' })}</b><br><span aria-hidden="true">${WMO(d.weather_code[i])[0]}</span><br>${Math.round(d.temperature_2m_max[i])}° / ${Math.round(d.temperature_2m_min[i])}°<br>${mr ? 'पाऊस' : 'Rain'} ${d.precipitation_probability_max[i] ?? 0}%</div>`; }).join('');
    const rainSoon = d.precipitation_probability_max.slice(0, 2).some((p) => p >= 60);
    $('#wx').innerHTML = `<h2 style="font-size:20px">${mr ? 'हवामान · गिरवी परिसर' : 'Weather · Girvi area'}</h2>
      <div class="wx"><span style="font-size:40px" aria-hidden="true">${ic}</span><b class="t">${Math.round(c.temperature_2m)}°C</b><div>${esc(mr ? wm : we)}<br><span class="small muted">${mr ? 'आर्द्रता' : 'Humidity'} ${c.relative_humidity_2m}% · ${mr ? 'वारा' : 'Wind'} ${Math.round(c.wind_speed_10m)} km/h</span></div></div>
      <div class="wxd">${days}</div>
      ${rainSoon ? msg('warn', mr ? 'पुढील 2 दिवसांत पावसाची शक्यता — फवारणी पुढे ढकला.' : 'Rain likely in the next 2 days — consider postponing spraying.') : ''}
      <span class="small muted">Open-Meteo</span>`;
  } catch { const el = $('#wx'); if (el) el.querySelector('.muted').textContent = mr ? 'हवामान सध्या उपलब्ध नाही.' : 'Weather not available right now.'; }
};

// =====================================================================
// STOCK BATCHES: expiry, damaged / expired write-off, adjustment
// =====================================================================
VIEWS.batches = async (app) => {
  if (!can('stock.view')) return denied(app);
  const pid = location.hash.split('/')[1];
  if (!S.products.length) await K.loadProducts();
  const p = S.products.find((x) => x.id === pid);
  const [{ data: bs, error }, { data: mv }] = await Promise.all([
    sb.from('product_batches').select('id,batch_no,expiry_date,mfg_date,purchase_rate,qty_on_hand,is_blocked,created_at').eq('product_id', pid).order('expiry_date', { ascending: true, nullsFirst: false }),
    sb.from('stock_movements').select('movement_type,qty,reason,created_at,batch_id').eq('product_id', pid).order('created_at', { ascending: false }).limit(40)
  ]);
  if (error) throw error;
  const t0 = today(), soon = daysAgo(-30);
  app.innerHTML = `<div class="wrap stack">${head(esc(p ? p.name : 'Batches'), '<a class="btn line sm" href="#products">← Stock</a>')}
    <div class="card scroll" style="padding:0"><table><thead><tr><th>Batch</th><th>Expiry</th><th class="n">Qty</th><th class="n">Cost / unit</th><th class="n">Value</th><th></th></tr></thead><tbody>
    ${(bs || []).length ? bs.map((b) => `<tr><td><b>${esc(b.batch_no)}</b>${b.is_blocked ? ' <span class="tag bad">Blocked</span>' : ''}</td>
      <td class="${b.expiry_date && b.expiry_date < t0 ? 'exp' : b.expiry_date && b.expiry_date <= soon ? 'soon' : ''}">${b.expiry_date ? fmtDate(b.expiry_date) : '—'}${b.expiry_date && b.expiry_date < t0 ? ' · expired' : ''}</td>
      <td class="n">${Number(b.qty_on_hand)}</td><td class="n">${inr(b.purchase_rate, 2)}</td><td class="n">${inr(Number(b.qty_on_hand) * Number(b.purchase_rate))}</td>
      <td>${can('stock.adjust') ? `<button class="btn line sm" type="button" data-a="${b.id}" data-n="${esc(b.batch_no)}" data-q="${b.qty_on_hand}">Adjust</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">No batches yet. Add stock or a purchase.</td></tr>'}
    </tbody></table></div>
    <section class="card stack"><h2 style="font-size:20px">Stock history</h2><div class="scroll"><table><thead><tr><th>When</th><th>Type</th><th class="n">Qty</th><th>Note</th></tr></thead><tbody>
    ${(mv || []).map((m) => `<tr><td>${esc(new Date(m.created_at).toLocaleString('en-IN'))}</td><td>${esc(m.movement_type.replace('_', ' '))}</td><td class="n" style="color:${Number(m.qty) < 0 ? '#9B1C1C' : '#0B6B1F'}">${Number(m.qty) > 0 ? '+' : ''}${Number(m.qty)}</td><td class="small">${esc(m.reason || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No movements yet.</td></tr>'}
    </tbody></table></div></section></div>`;
  app.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
    const dlg = $('#dlg');
    dlg.innerHTML = `<form class="stack" id="af"><h2>Adjust batch ${esc(b.dataset.n)}</h2><p class="muted" style="margin:0">Now in stock: ${esc(b.dataset.q)}</p>
      <label class="f">What happened?<select id="a_t"><option value="damaged">Damaged (remove)</option><option value="expired">Expired (remove)</option><option value="adjustment">Count correction (+ or −)</option></select></label>
      <label class="f">Quantity<input id="a_q" type="number" step="any" required></label>
      <label class="f">Reason<input id="a_r" required placeholder="e.g. bag torn, physical count"></label><div id="amsg"></div>
      <div class="row"><button class="btn" type="submit">Save</button><button class="btn line" type="button" id="ax">Close</button></div></form>`;
    dlg.showModal(); $('#ax').onclick = () => dlg.close();
    $('#af').onsubmit = async (e) => {
      e.preventDefault();
      const { error: er } = await sb.rpc('adjust_stock', { p_batch_id: b.dataset.a, p_qty: Number($('#a_q').value), p_type: $('#a_t').value, p_reason: $('#a_r').value.trim() });
      if (er) { $('#amsg').innerHTML = msg('err', friendly(er)); return; }
      dlg.close(); S.products = []; route_();
    };
  });
};

// =====================================================================
// UPDATE STOCK (owner + staff with stock.adjust)
// =====================================================================
VIEWS.stockupdate = async (app) => {
  if (!can('stock.adjust')) return denied(app);
  const pid = location.hash.split('/')[1];
  await K.loadProducts();
  const draw = (q = '') => {
    const ql = q.trim().toLowerCase();
    const list = S.products.filter((p) => !ql || [p.name, p.name_mr, p.manufacturer, p.barcode].some((x) => x && String(x).toLowerCase().includes(ql)));
    $('#sul').innerHTML = list.length ? list.map((p) => {
      const stt = p.stock <= 0 ? 'out' : p.stock <= Number(p.low_stock_threshold) ? 'low' : 'ok';
      return `<tr><td><b>${esc(p.name)}</b><div class="small muted">${esc([p.pack_size, p.manufacturer].filter(Boolean).join(' · '))}</div></td>
        <td class="n"><span class="tag ${stt}">${p.stock} ${esc(p.unit)}</span></td>
        <td style="white-space:nowrap"><button class="btn sm" type="button" data-u="${p.id}">Update</button></td></tr>`;
    }).join('') : '<tr><td colspan="3" class="empty">No product found.</td></tr>';
    $('#sul').querySelectorAll('[data-u]').forEach((b) => b.onclick = () => openStock(b.dataset.u));
  };
  app.innerHTML = `<div class="wrap stack">${head('Update stock', can('stock.view') ? '<a class="btn line sm" href="#products">All products</a>' : '')}
    <p class="muted" style="margin:0">Add new stock, remove damaged or expired stock, or correct the count after checking the shelf. Every change is saved in the stock history with your name.</p>
    <input id="suq" type="search" placeholder="Search product name, company or barcode" style="max-width:480px">
    <div class="card scroll" style="padding:0"><table><thead><tr><th>Product</th><th class="n">In stock</th><th></th></tr></thead><tbody id="sul"></tbody></table></div></div>`;
  $('#suq').oninput = (e) => draw(e.target.value);
  draw();
  if (pid && S.products.some((p) => p.id === pid)) openStock(pid);
};

async function openStock(pid) {
  const p = S.products.find((x) => x.id === pid); if (!p) return;
  const dlg = $('#dlg');
  dlg.innerHTML = `<div class="stack"><h2>${esc(p.name)}</h2><p class="muted" style="margin:0">Loading batches…</p></div>`;
  if (!dlg.open) dlg.showModal();
  const { data: bs, error } = await sb.from('product_batches').select('id,batch_no,expiry_date,mfg_date,purchase_rate,qty_on_hand').eq('product_id', pid).order('expiry_date', { ascending: true, nullsFirst: false });
  if (error) { dlg.innerHTML = `<div class="stack">${msg('err', friendly(error))}<button class="btn line" type="button" onclick="this.closest('dialog').close()">Close</button></div>`; return; }
  const batches = bs || [];
  const bopt = (withNew) => batches.map((b) => `<option value="${b.id}">${esc(b.batch_no)} — ${Number(b.qty_on_hand)} ${esc(p.unit)}${b.expiry_date ? ' · exp ' + esc(fmtDate(b.expiry_date)) : ''}</option>`).join('') + (withNew ? '<option value="__new">+ New batch</option>' : '');
  let mode = 'add';
  const body = () => {
    if (mode === 'add') return `
      <label class="f">Batch<select id="su_b">${bopt(true)}</select></label>
      <div id="su_new" class="form"${batches.length ? ' hidden' : ''}>
        <label class="f">New batch no.<input id="su_bn" placeholder="as printed on the pack"></label>
        <label class="f">Purchase rate ₹ / unit (excl. GST)<input id="su_rate" type="number" min="0" step="0.01"></label>
        <label class="f">Mfg date<input id="su_mfg" type="date"></label>
        <label class="f">Expiry date<input id="su_exp" type="date"></label>
      </div>
      <label class="f">Quantity to add (${esc(p.unit)})<input id="su_q" type="number" min="0" step="any" required></label>
      <label class="f">Note<input id="su_r" placeholder="e.g. received from supplier" value="Stock received"></label>`;
    if (!batches.length) return `<p class="muted" style="margin:0">This product has no batches yet. Use “Add stock” first.</p>`;
    if (mode === 'remove') return `
      <label class="f">Batch<select id="su_b">${bopt(false)}</select></label>
      <label class="f">Why?<select id="su_t"><option value="damaged">Damaged</option><option value="expired">Expired</option></select></label>
      <label class="f">Quantity to remove (${esc(p.unit)})<input id="su_q" type="number" min="0" step="any" required></label>
      <label class="f">Reason<input id="su_r" required placeholder="e.g. bag torn, leaking bottle"></label>`;
    return `
      <label class="f">Batch<select id="su_b">${bopt(false)}</select></label>
      <p class="small muted" style="margin:0" id="su_cur"></p>
      <label class="f">Actual count on the shelf (${esc(p.unit)})<input id="su_q" type="number" min="0" step="any" required></label>
      <label class="f">Reason<input id="su_r" required value="Physical count"></label>`;
  };
  const render = () => {
    dlg.innerHTML = `<form class="stack" id="suf"><h2>${esc(p.name)}</h2>
      <p class="muted" style="margin:0">Now in stock: <b>${p.stock} ${esc(p.unit)}</b> in ${batches.length} batch${batches.length === 1 ? '' : 'es'}</p>
      <div class="tabs">${[['add', 'Add stock'], ['remove', 'Remove'], ['count', 'Correct count']].map(([k, l]) => `<button type="button" data-m="${k}" class="${mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${body()}<div id="sum"></div>
      <div class="row"><button class="btn" type="submit"${mode !== 'add' && !batches.length ? ' disabled' : ''}>Save</button><button class="btn line" type="button" id="sux">Close</button></div></form>`;
    dlg.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { mode = b.dataset.m; render(); });
    $('#sux').onclick = () => dlg.close();
    const sel = $('#su_b');
    const sync = () => {
      if (mode === 'add') $('#su_new').hidden = sel && sel.value !== '__new';
      if (mode === 'count' && sel) { const b = batches.find((x) => x.id === sel.value); $('#su_cur').textContent = b ? `System shows ${Number(b.qty_on_hand)} ${p.unit} in batch ${b.batch_no}.` : ''; }
    };
    if (sel) { sel.onchange = sync; sync(); }
    $('#suf').onsubmit = save;
  };
  const save = async (e) => {
    e.preventDefault();
    const err = (t) => { $('#sum').innerHTML = msg('err', t); };
    const q = Number($('#su_q') && $('#su_q').value);
    const reason = ($('#su_r') && $('#su_r').value.trim()) || '';
    const sel = $('#su_b'); const bid = sel ? sel.value : '__new';
    let call;
    if (mode === 'add') {
      if (!(q > 0)) return err('Enter the quantity to add.');
      if (bid === '__new' || !batches.length) {
        const bn = $('#su_bn').value.trim(), rate = $('#su_rate').value, mfg = $('#su_mfg').value || null, exp = $('#su_exp').value || null;
        if (!bn) return err('Enter the batch number.');
        if (rate === '') return err('Enter the purchase rate.');
        if (mfg && exp && exp < mfg) return err('Expiry date is before the manufacturing date.');
        if (batches.some((b) => b.batch_no.toLowerCase() === bn.toLowerCase())) return err('Batch ' + bn + ' already exists — pick it from the list instead.');
        call = sb.rpc('add_opening_stock', { p_product_id: p.id, p_batch_no: bn, p_qty: q, p_purchase_rate: Number(rate), p_expiry: exp, p_mfg: mfg });
      } else {
        call = sb.rpc('adjust_stock', { p_batch_id: bid, p_qty: q, p_type: 'adjustment', p_reason: reason || 'Stock received' });
      }
    } else if (mode === 'remove') {
      const b = batches.find((x) => x.id === bid);
      if (!(q > 0)) return err('Enter the quantity to remove.');
      if (b && q > Number(b.qty_on_hand)) return err(`Batch ${b.batch_no} has only ${Number(b.qty_on_hand)} ${p.unit}.`);
      if (!reason) return err('Enter a reason.');
      call = sb.rpc('adjust_stock', { p_batch_id: bid, p_qty: q, p_type: $('#su_t').value, p_reason: reason });
    } else {
      const b = batches.find((x) => x.id === bid);
      if ($('#su_q').value === '' || q < 0) return err('Enter the actual count.');
      const delta = Math.round((q - Number(b.qty_on_hand)) * 1000) / 1000;
      if (delta === 0) return err('The count already matches — nothing to change.');
      if (!reason) return err('Enter a reason.');
      call = sb.rpc('adjust_stock', { p_batch_id: bid, p_qty: delta, p_type: 'adjustment', p_reason: reason });
    }
    const btn = $('#suf button[type=submit]'); btn.disabled = true; btn.textContent = 'Saving…';
    const { error: er } = await call;
    if (er) { btn.disabled = false; btn.textContent = 'Save'; return err(/duplicate|unique/i.test(er.message) ? 'This batch number already exists for this product.' : friendly(er)); }
    dlg.close(); S.products = [];
    if (location.hash.startsWith('#stockupdate/')) location.hash = '#stockupdate'; else route_();
  };
  render();
}

// =====================================================================
// FARMER LEDGER
// =====================================================================
VIEWS.ledger = async (app) => {
  if (!can('customers.ledger')) return denied(app);
  const cid = location.hash.split('/')[1];
  const [{ data: c }, { data: rows, error }, { data: crops }] = await Promise.all([
    sb.from('customers').select('id,name,village,mobile,whatsapp,whatsapp_opt_in,credit_limit,land_area_acres').eq('id', cid).single(),
    sb.from('customer_ledger').select('entry_date,entry_type,debit,credit,narration,ref_table,ref_id').eq('customer_id', cid).order('entry_date').order('id'),
    sb.from('customer_crops').select('crop_name,area_acres,season').eq('customer_id', cid)
  ]);
  if (error) throw error;
  let bal = 0;
  const lines = (rows || []).map((r) => { bal = r2(bal + Number(r.debit) - Number(r.credit)); return { ...r, bal }; });
  const wa = c.whatsapp || c.mobile;
  const remind = `नमस्कार ${c.name},\nशंभुराज कृषीसेवा केंद्र, गिरवी येथे आपली बाकी रक्कम ${inr(bal)} आहे. कृपया सोयीनुसार भरणा करावा.\nधन्यवाद!`;
  app.innerHTML = `<div class="wrap stack">${head(esc(c.name), `<a class="btn line sm" href="#customers">← Farmers</a><button class="btn line sm" type="button" id="csv">Excel</button>${wa && bal > 0 ? `<a class="btn gold sm" target="_blank" rel="noopener" href="https://wa.me/91${esc(wa)}?text=${encodeURIComponent(remind)}">WhatsApp reminder</a>` : ''}`)}
    <div class="kpis"><div class="kpi ${bal > 0 ? '' : 'main'}"><span>Balance due</span><b style="${bal > 0 ? 'color:var(--warn)' : ''}">${inr(bal)}</b></div>
      <div class="kpi"><span>Credit limit</span><b>${inr(c.credit_limit)}</b></div>
      <div class="kpi"><span>Village · mobile</span><b style="font-size:18px">${esc([c.village, c.mobile].filter(Boolean).join(' · ') || '—')}</b><span class="small">${c.land_area_acres ? esc(c.land_area_acres) + ' acres · ' : ''}${(crops || []).map((x) => esc(x.crop_name)).join(', ')}</span></div></div>
    ${wa && bal > 0 && !c.whatsapp_opt_in ? msg('warn', 'This farmer has not agreed to WhatsApp messages. Ask before sending a reminder.') : ''}
    <div class="card scroll" style="padding:0"><table><thead><tr><th>Date</th><th>Entry</th><th class="n">Bill (Dr)</th><th class="n">Paid (Cr)</th><th class="n">Balance</th></tr></thead><tbody>
    ${lines.length ? lines.map((r) => `<tr><td>${fmtDate(r.entry_date)}</td><td>${r.ref_table === 'sales' && r.entry_type === 'sale' ? `<a href="#invoice/${esc(r.ref_id)}">${esc(r.narration || 'Bill')}</a>` : esc(r.narration || r.entry_type.replace('_', ' '))}</td>
      <td class="n">${Number(r.debit) ? inr(r.debit, 2) : ''}</td><td class="n">${Number(r.credit) ? inr(r.credit, 2) : ''}</td><td class="n"><b>${inr(r.bal, 2)}</b></td></tr>`).join('') : '<tr><td colspan="5" class="empty">No entries yet.</td></tr>'}
    </tbody></table></div></div>`;
  $('#csv').onclick = () => downloadCSV(`ledger-${c.name}.csv`, [['Date', 'Entry', 'Debit', 'Credit', 'Balance'], ...lines.map((r) => [r.entry_date, r.narration || r.entry_type, r.debit, r.credit, r.bal])]);
};

// =====================================================================
// SUPPLIERS
// =====================================================================
VIEWS.suppliers = async (app) => {
  if (!can('suppliers.view')) return denied(app);
  const { data, error } = await sb.from('supplier_balances').select('supplier_id,name,outstanding').order('name');
  if (error) throw error;
  const { data: det } = await sb.from('suppliers').select('id,company_name,phone,gstin');
  const info = Object.fromEntries((det || []).map((d) => [d.id, d]));
  app.innerHTML = `<div class="wrap stack">${head('Suppliers', can('suppliers.manage') ? '<button class="btn" type="button" id="addS">+ Add supplier</button>' : '')}
    <div class="card scroll" style="padding:0"><table><thead><tr><th>Supplier</th><th>Phone</th><th>GSTIN</th><th class="n">We owe</th><th></th></tr></thead><tbody>
    ${(data || []).length ? data.map((s) => { const d = info[s.supplier_id] || {}; return `<tr><td><b>${esc(s.name)}</b><div class="small muted">${esc(d.company_name || '')}</div></td><td>${esc(d.phone || '')}</td><td class="small">${esc(d.gstin || '')}</td>
      <td class="n" style="${Number(s.outstanding) > 0 ? 'color:var(--warn);font-weight:700' : ''}">${inr(s.outstanding)}</td>
      <td style="white-space:nowrap"><a class="btn line sm" href="#sledger/${s.supplier_id}">Ledger</a> ${can('suppliers.pay') ? `<button class="btn sm" type="button" data-p="${s.supplier_id}" data-n="${esc(s.name)}" data-o="${s.outstanding}">Pay</button>` : ''}</td></tr>`; }).join('') : '<tr><td colspan="5" class="empty">No suppliers yet.</td></tr>'}
    </tbody></table></div></div>`;
  const add = $('#addS'); if (add) add.onclick = () => {
    const dlg = $('#dlg');
    dlg.innerHTML = `<form class="stack" id="sf2"><h2>Add supplier</h2><div class="form">
      <label class="f">Name<input id="s_n" required></label><label class="f">Company<input id="s_c"></label>
      <label class="f">Phone<input id="s_p" inputmode="tel"></label><label class="f">GSTIN<input id="s_g" maxlength="15" style="text-transform:uppercase"></label>
      <label class="f">State code<input id="s_sc" value="27" maxlength="2"></label><label class="f">Licence no.<input id="s_l"></label></div>
      <label class="f">Address<input id="s_a"></label><div id="smsg2"></div>
      <div class="row"><button class="btn" type="submit">Save</button><button class="btn line" type="button" id="sx2">Close</button></div></form>`;
    dlg.showModal(); $('#sx2').onclick = () => dlg.close();
    $('#sf2').onsubmit = async (e) => {
      e.preventDefault();
      const g = $('#s_g').value.trim().toUpperCase() || null;
      const { error: er } = await sb.from('suppliers').insert({ name: $('#s_n').value.trim(), company_name: $('#s_c').value.trim() || null, phone: $('#s_p').value.trim() || null, gstin: g, state_code: $('#s_sc').value.trim() || '27', license_no: $('#s_l').value.trim() || null, address: $('#s_a').value.trim() || null, created_by: S.user.id });
      if (er) { $('#smsg2').innerHTML = msg('err', /gstin/.test(er.message) ? 'GSTIN format is not valid.' : friendly(er)); return; }
      dlg.close(); route_();
    };
  };
  app.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => supplierPay(b.dataset.p, b.dataset.n, Number(b.dataset.o)));
};
function supplierPay(sid, name, due, purchaseId = null) {
  const dlg = $('#dlg'); const txn = uuid();
  dlg.innerHTML = `<form class="stack" id="spf"><h2>Pay ${esc(name)}</h2><p style="margin:0">We owe <b>${inr(due)}</b>. Part payments are fine.</p><div class="form">
    <label class="f">Amount ₹<input id="sp_a" type="number" min="1" step="any" required value="${due > 0 ? due : ''}"></label>
    <label class="f">Method<select id="sp_m"><option value="bank_transfer">Bank transfer</option><option value="upi">UPI</option><option value="cash">Cash</option><option value="cheque">Cheque</option></select></label>
    <label class="f">Reference<input id="sp_r"></label></div><div id="spmsg"></div>
    <div class="row"><button class="btn" type="submit">Save payment</button><button class="btn line" type="button" id="spx">Close</button></div></form>`;
  dlg.showModal(); $('#spx').onclick = () => dlg.close();
  $('#spf').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.rpc('record_supplier_payment', { p: { client_txn_id: txn, supplier_id: sid, purchase_id: purchaseId, method: $('#sp_m').value, amount: Number($('#sp_a').value), reference: $('#sp_r').value.trim() || null } });
    if (error) { $('#spmsg').innerHTML = msg('err', friendly(error)); return; }
    dlg.close(); route_();
  };
}
VIEWS.sledger = async (app) => {
  if (!can('suppliers.view')) return denied(app);
  const sid = location.hash.split('/')[1];
  const [{ data: s }, { data: rows, error }] = await Promise.all([
    sb.from('suppliers').select('name,company_name,phone,gstin').eq('id', sid).single(),
    sb.from('supplier_ledger').select('entry_date,entry_type,debit,credit,narration').eq('supplier_id', sid).order('entry_date').order('id')
  ]);
  if (error) throw error;
  let bal = 0; const lines = (rows || []).map((r) => { bal = r2(bal + Number(r.credit) - Number(r.debit)); return { ...r, bal }; });
  app.innerHTML = `<div class="wrap stack">${head(esc(s.name), `<a class="btn line sm" href="#suppliers">← Suppliers</a><button class="btn line sm" type="button" id="csv">Excel</button>${can('suppliers.pay') ? '<button class="btn sm" type="button" id="pay">Pay</button>' : ''}`)}
    <div class="kpis"><div class="kpi"><span>We owe</span><b style="color:var(--warn)">${inr(bal)}</b></div><div class="kpi"><span>Phone · GSTIN</span><b style="font-size:17px">${esc([s.phone, s.gstin].filter(Boolean).join(' · ') || '—')}</b></div></div>
    <div class="card scroll" style="padding:0"><table><thead><tr><th>Date</th><th>Entry</th><th class="n">Purchase</th><th class="n">Paid</th><th class="n">Balance</th></tr></thead><tbody>
    ${lines.length ? lines.map((r) => `<tr><td>${fmtDate(r.entry_date)}</td><td>${esc(r.narration || r.entry_type)}</td><td class="n">${Number(r.credit) ? inr(r.credit, 2) : ''}</td><td class="n">${Number(r.debit) ? inr(r.debit, 2) : ''}</td><td class="n"><b>${inr(r.bal, 2)}</b></td></tr>`).join('') : '<tr><td colspan="5" class="empty">No entries yet.</td></tr>'}
    </tbody></table></div></div>`;
  $('#csv').onclick = () => downloadCSV(`supplier-${s.name}.csv`, [['Date', 'Entry', 'Purchase', 'Paid', 'Balance'], ...lines.map((r) => [r.entry_date, r.narration || r.entry_type, r.credit, r.debit, r.bal])]);
  const pb = $('#pay'); if (pb) pb.onclick = () => supplierPay(sid, s.name, bal);
};

// =====================================================================
// PURCHASES
// =====================================================================
VIEWS.purchases = async (app) => {
  if (!can('purchases.view')) return denied(app);
  const { data, error } = await sb.from('purchases').select('id,supplier_id,supplier_invoice_no,invoice_date,status,grand_total,suppliers(name)').order('invoice_date', { ascending: false }).limit(150);
  if (error) throw error;
  app.innerHTML = `<div class="wrap stack">${head('Purchases', `${(data || []).length ? '<button class="btn line sm" type="button" id="csv">Excel</button>' : ''}${can('purchases.create') ? '<a class="btn" href="#newpurchase">+ New purchase</a>' : ''}`)}
    <p class="muted" style="margin:0">A confirmed purchase adds stock (by batch and expiry) and adds the amount to the supplier's account.</p>
    <div class="card scroll" style="padding:0"><table><thead><tr><th>Date</th><th>Supplier</th><th>Bill no.</th><th class="n">Total</th><th>Status</th><th></th></tr></thead><tbody>
    ${(data || []).length ? data.map((p) => `<tr><td>${fmtDate(p.invoice_date)}</td><td>${esc(p.suppliers?.name || '')}</td><td>${esc(p.supplier_invoice_no)}</td><td class="n">${inr(p.grand_total)}</td>
      <td>${p.status === 'confirmed' ? '<span class="tag ok">Stock added</span>' : p.status === 'draft' ? '<span class="tag low">Draft</span>' : '<span class="tag bad">Cancelled</span>'}</td>
      <td style="white-space:nowrap">${p.status === 'draft' && can('purchases.confirm') ? `<button class="btn sm" type="button" data-c="${p.id}">Confirm & add stock</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">No purchases yet.</td></tr>'}
    </tbody></table></div></div>`;
  const cs = $('#csv'); if (cs) cs.onclick = () => downloadCSV('purchases.csv', [['Date', 'Supplier', 'Bill no', 'Total', 'Status'], ...data.map((p) => [p.invoice_date, p.suppliers?.name, p.supplier_invoice_no, p.grand_total, p.status])]);
  app.querySelectorAll('[data-c]').forEach((b) => b.onclick = async () => {
    b.disabled = true; b.textContent = 'Adding stock…';
    const { error: er } = await sb.rpc('confirm_purchase', { p_purchase_id: b.dataset.c });
    if (er) { b.disabled = false; b.textContent = 'Confirm & add stock'; app.querySelector('.wrap').insertAdjacentHTML('afterbegin', msg('err', friendly(er))); return; }
    S.products = []; route_();
  });
};
VIEWS.newpurchase = async (app) => {
  if (!can('purchases.create')) return denied(app);
  await K.loadProducts();
  const { data: sups } = await sb.from('suppliers').select('id,name').eq('is_active', true).order('name');
  const P = { txn: uuid(), lines: [] };
  app.innerHTML = `<div class="wrap stack">${head('New purchase', '<a class="btn line sm" href="#purchases">← Purchases</a>')}
    ${!(sups || []).length ? msg('warn', 'Add a supplier first (Suppliers → Add supplier).') : ''}
    <div class="card form">
      <label class="f">Supplier<select id="np_s">${(sups || []).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
      <label class="f">Supplier bill no.<input id="np_no" required></label>
      <label class="f">Bill date<input id="np_d" type="date" value="${today()}"></label>
      <label class="f">Freight / hamali ₹<input id="np_o" type="number" min="0" step="any" value="0"></label>
    </div>
    <div class="card stack">
      <label class="search" style="border:1.5px solid var(--forest);max-width:none"><input id="np_q" placeholder="Type product name to add a line…" aria-label="Add product" autocomplete="off"></label>
      <div id="np_res"></div>
      <div class="scroll"><table><thead><tr><th>Product</th><th>Batch no.</th><th>Expiry</th><th class="n">Qty</th><th class="n">Free</th><th class="n">Rate (excl. GST)</th><th class="n">GST %</th><th class="n">Amount</th><th></th></tr></thead><tbody id="np_l"></tbody></table></div>
      <div id="np_t" class="totals" style="margin-left:auto;min-width:260px"></div>
      <div id="np_msg"></div>
      <div class="row"><button class="btn line" type="button" id="np_draft">Save as draft</button>${can('purchases.confirm') ? '<button class="btn" type="button" id="np_ok">Save & add stock</button>' : ''}</div>
    </div></div>`;
  const calc = () => {
    let taxable = 0, tax = 0;
    P.lines.forEach((l) => { const t = r2(l.qty * l.rate); const tx = r2(t * l.gst / 100); l.amount = r2(t + tx); taxable += t; tax += tx; });
    const other = Number($('#np_o').value) || 0, total = Math.round(taxable + tax + other);
    $('#np_t').innerHTML = `<div><span>Taxable</span><span>${inr(taxable, 2)}</span></div><div><span>GST</span><span>${inr(tax, 2)}</span></div><div><span>Freight</span><span>${inr(other, 2)}</span></div><div style="font-weight:800;font-size:19px"><span>Total</span><span>${inr(total)}</span></div>`;
  };
  const drawL = () => {
    $('#np_l').innerHTML = P.lines.length ? P.lines.map((l, i) => `<tr class="pline"><td><b>${esc(l.name)}</b><div class="small muted">${esc(l.unit)}</div></td>
      <td><input data-i="${i}" data-k="batch_no" value="${esc(l.batch_no)}" required></td><td><input type="date" data-i="${i}" data-k="expiry_date" value="${esc(l.expiry_date)}"></td>
      <td><input type="number" min="0.001" step="any" data-i="${i}" data-k="qty" value="${l.qty}"></td><td><input type="number" min="0" step="any" data-i="${i}" data-k="free_qty" value="${l.free_qty}"></td>
      <td><input type="number" min="0" step="any" data-i="${i}" data-k="rate" value="${l.rate}"></td>
      <td><select data-i="${i}" data-k="gst">${[0, 5, 12, 18, 28].map((g) => `<option ${Number(l.gst) === g ? 'selected' : ''}>${g}</option>`).join('')}</select></td>
      <td class="n">${inr(l.amount || 0, 2)}</td><td><button class="btn danger sm" type="button" data-x="${i}" aria-label="Remove">✕</button></td></tr>`).join('') : '<tr><td colspan="9" class="empty">Add the products on this supplier bill.</td></tr>';
    $('#np_l').querySelectorAll('[data-k]').forEach((el) => el.onchange = () => { const l = P.lines[Number(el.dataset.i)], k = el.dataset.k; l[k] = ['qty', 'free_qty', 'rate', 'gst'].includes(k) ? Number(el.value) || 0 : el.value.trim(); calc(); setTimeout(drawL, 0); });
    $('#np_l').querySelectorAll('[data-x]').forEach((b) => b.onclick = () => { P.lines.splice(Number(b.dataset.x), 1); drawL(); });
    calc();
  };
  $('#np_o').onchange = calc;
  $('#np_q').oninput = (e) => {
    const q = e.target.value.trim().toLowerCase(); if (!q) { $('#np_res').innerHTML = ''; return; }
    const res = S.products.filter((p) => [p.name, p.name_mr, p.manufacturer].some((x) => (x || '').toLowerCase().includes(q))).slice(0, 8);
    $('#np_res').innerHTML = res.length ? `<div class="list-pick">${res.map((p, i) => `<button type="button" data-i="${i}"><span><b>${esc(p.name)}</b> <span class="small muted">${esc(p.pack_size || '')}</span></span><span class="small">stock ${p.stock}</span></button>`).join('')}</div>` : '<p class="muted small" style="margin:0">Not found. Add it first under Stock → Add product.</p>';
    $('#np_res').querySelectorAll('[data-i]').forEach((b) => b.onclick = () => {
      const p = res[Number(b.dataset.i)];
      P.lines.push({ product_id: p.id, name: p.name, unit: p.unit, batch_no: '', expiry_date: '', qty: 1, free_qty: 0, rate: 0, gst: Number(p.gst_rate) || 0 });
      $('#np_q').value = ''; $('#np_res').innerHTML = ''; drawL();
    });
  };
  const submit = async (confirm) => {
    const no = $('#np_no').value.trim();
    if (!$('#np_s').value) { $('#np_msg').innerHTML = msg('err', 'Choose a supplier.'); return; }
    if (!no) { $('#np_msg').innerHTML = msg('err', 'Enter the supplier bill number.'); return; }
    if (!P.lines.length) { $('#np_msg').innerHTML = msg('err', 'Add at least one product.'); return; }
    if (P.lines.some((l) => !l.batch_no || !(l.qty > 0))) { $('#np_msg').innerHTML = msg('err', 'Every line needs a batch number and quantity.'); return; }
    const { data, error } = await sb.rpc('save_purchase', { p: { client_txn_id: P.txn, supplier_id: $('#np_s').value, supplier_invoice_no: no, invoice_date: $('#np_d').value || today(), other_charges: Number($('#np_o').value) || 0, confirm,
      items: P.lines.map((l) => ({ product_id: l.product_id, batch_no: l.batch_no, expiry_date: l.expiry_date || null, qty: l.qty, free_qty: l.free_qty, rate: l.rate, gst_rate: l.gst })) } });
    if (error) { $('#np_msg').innerHTML = msg('err', /duplicate key.*supplier_invoice/.test(error.message) ? 'This supplier bill number is already entered.' : friendly(error)); return; }
    S.products = []; location.hash = '#purchases';
    if (data?.status === 'duplicate') return;
  };
  $('#np_draft').onclick = () => submit(false);
  const ok = $('#np_ok'); if (ok) ok.onclick = () => submit(true);
  drawL();
};

// =====================================================================
// EXPENSES
// =====================================================================
const EXP = { rent: 'Rent', electricity: 'Electricity', salary: 'Salary', transport: 'Transport', hamali: 'Hamali', telephone: 'Phone / internet', maintenance: 'Maintenance', licence_fees: 'Licence fees', bank_charges: 'Bank charges', other: 'Other' };
VIEWS.expenses = async (app) => {
  if (!can('expenses.view')) return denied(app);
  const from = daysAgo(89);
  const { data, error } = await sb.from('expenses').select('id,category,amount,method,expense_date,description').gte('expense_date', from).order('expense_date', { ascending: false });
  if (error) throw error;
  const total = (data || []).reduce((a, e) => a + Number(e.amount), 0);
  const byCat = {}; (data || []).forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount); });
  app.innerHTML = `<div class="wrap stack">${head('Expenses', `${(data || []).length ? '<button class="btn line sm" type="button" id="csv">Excel</button>' : ''}`)}
    ${can('expenses.manage') ? `<form class="card form" id="ef">
      <label class="f">Type<select id="e_c">${Object.entries(EXP).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label class="f">Amount ₹<input id="e_a" type="number" min="1" step="any" required></label>
      <label class="f">Paid by<select id="e_m"><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank_transfer">Bank transfer</option><option value="cheque">Cheque</option></select></label>
      <label class="f">Date<input id="e_d" type="date" value="${today()}"></label>
      <label class="f">Note<input id="e_n"></label>
      <button class="btn" type="submit" style="align-self:flex-end">Add expense</button></form><div id="emsg"></div>` : ''}
    <div class="kpis"><div class="kpi main"><span>Last 90 days</span><b>${inr(total)}</b></div>${Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `<div class="kpi"><span>${esc(EXP[k] || k)}</span><b>${inr(v)}</b></div>`).join('')}</div>
    <div class="card scroll" style="padding:0"><table><thead><tr><th>Date</th><th>Type</th><th>Note</th><th>Paid by</th><th class="n">Amount</th></tr></thead><tbody>
    ${(data || []).length ? data.map((e) => `<tr><td>${fmtDate(e.expense_date)}</td><td>${esc(EXP[e.category] || e.category)}</td><td>${esc(e.description || '')}</td><td>${esc(e.method.replace('_', ' '))}</td><td class="n">${inr(e.amount, 2)}</td></tr>`).join('') : '<tr><td colspan="5" class="empty">No expenses in the last 90 days.</td></tr>'}
    </tbody></table></div></div>`;
  const cs = $('#csv'); if (cs) cs.onclick = () => downloadCSV('expenses.csv', [['Date', 'Type', 'Note', 'Method', 'Amount'], ...data.map((e) => [e.expense_date, EXP[e.category], e.description, e.method, e.amount])]);
  const f = $('#ef'); if (f) { const txn = uuid(); f.onsubmit = async (e) => {
    e.preventDefault();
    const { error: er } = await sb.rpc('record_expense', { p: { client_txn_id: txn, category: $('#e_c').value, amount: Number($('#e_a').value), method: $('#e_m').value, expense_date: $('#e_d').value || today(), description: $('#e_n').value.trim() || null } });
    if (er) { $('#emsg').innerHTML = msg('err', friendly(er)); return; }
    route_();
  }; }
};

// =====================================================================
// REPORTS
// =====================================================================
VIEWS.reports = async (app) => {
  if (!can('reports.view')) return denied(app);
  let from = store.get('ksk.rfrom', daysAgo(29)), to = store.get('ksk.rto', today()), tab = store.get('ksk.rtab', 'summary');
  const tabs = [['summary', 'Summary'], ['day', 'Daily'], ['product', 'Products'], ['category', 'Categories'], ['customer', 'Farmers'], ['staff', 'Staff']];
  if (can('reports.gst')) tabs.push(['gst', 'GST']);
  if (can('reports.profit')) tabs.push(['stock', 'Stock value'], ['expiry', 'Expiry']);
  const draw = async () => {
    app.innerHTML = `<div class="wrap stack">${head('Reports', '<button class="btn line sm" type="button" id="csv">Download Excel</button>')}
      <div class="card row">
        <label class="f">From<input id="r_f" type="date" value="${from}"></label><label class="f">To<input id="r_t" type="date" value="${to}"></label>
        <div class="row" style="align-self:flex-end">${[['7 days', 6], ['30 days', 29], ['This FY', 'fy']].map(([l, v]) => `<button class="btn line sm" type="button" data-q="${v}">${l}</button>`).join('')}</div>
      </div>
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
      <div id="rbody"><div class="empty">Loading…</div></div></div>`;
    $('#r_f').onchange = (e) => { from = e.target.value; store.set('ksk.rfrom', from); draw(); };
    $('#r_t').onchange = (e) => { to = e.target.value; store.set('ksk.rto', to); draw(); };
    app.querySelectorAll('[data-q]').forEach((b) => b.onclick = () => { from = b.dataset.q === 'fy' ? fyStart() : daysAgo(Number(b.dataset.q)); to = today(); store.set('ksk.rfrom', from); store.set('ksk.rto', to); draw(); });
    app.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { tab = b.dataset.t; store.set('ksk.rtab', tab); draw(); });
    let rows = [];
    const body = $('#rbody');
    try {
      if (tab === 'summary') {
        const { data: r, error } = await sb.rpc('report_financial_summary', { p_from: from, p_to: to }); if (error) throw error;
        const c = r.collections, s = r.sales;
        rows = [['Item', 'Amount'], ['Bills', s.bills], ['Sales (bills total)', s.gross_sales], ['Taxable value', s.taxable_value], ['GST collected', s.gst_collected], ['Given on credit', s.given_on_credit],
          ['Collected cash', c.cash], ['Collected UPI', c.upi], ['Collected bank', c.bank_transfer], ['Collected cheque', c.cheque], ['Collected total', c.total], ['Purchases', r.purchases], ['Expenses', r.expenses],
          ['Farmers owe (all time)', r.outstanding.customers], ['We owe suppliers (all time)', r.outstanding.suppliers]];
        if (r.profit) rows.push(['Cost of goods sold', r.profit.cost_of_goods_sold], ['Gross profit', r.profit.gross_profit], ['Net profit', r.profit.net_profit]);
        body.innerHTML = `<div class="kpis">
          <div class="kpi main"><span>Sales</span><b>${inr(s.gross_sales)}</b><span>${s.bills} bills</span></div>
          <div class="kpi"><span>Collected</span><b>${inr(c.total)}</b><span class="small">Cash ${inr(c.cash)} · UPI ${inr(c.upi)} · Bank ${inr(c.bank_transfer)}</span></div>
          <div class="kpi"><span>Given on credit</span><b style="color:var(--warn)">${inr(s.given_on_credit)}</b></div>
          <div class="kpi"><span>GST collected</span><b>${inr(s.gst_collected)}</b></div>
          <div class="kpi"><span>Purchases</span><b>${inr(r.purchases)}</b></div><div class="kpi"><span>Expenses</span><b>${inr(r.expenses)}</b></div>
          ${r.profit ? `<div class="kpi"><span>Gross profit</span><b>${inr(r.profit.gross_profit)}</b><span class="small">sales value − cost, GST excluded</span></div><div class="kpi main"><span>Net profit</span><b>${inr(r.profit.net_profit)}</b><span>after expenses</span></div>` : ''}
          </div><p class="small muted">Sales, money collected, credit and profit are different numbers: credit is sold but not yet paid; profit excludes GST.</p>`;
      } else if (tab === 'gst') {
        const { data, error } = await sb.rpc('report_gst', { p_from: from, p_to: to }); if (error) throw error;
        rows = [['GST %', 'HSN', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'], ...(data || []).map((r) => [r.gst_rate, r.hsn_code, r.taxable, r.cgst, r.sgst, r.igst, r.total])];
        body.innerHTML = tableHTML(rows, [2, 3, 4, 5, 6], 'No GST bills in this period.');
      } else if (tab === 'stock') {
        const { data, error } = await sb.rpc('report_inventory_valuation'); if (error) throw error;
        const tc = (data || []).reduce((a, r) => a + Number(r.value_at_cost), 0), tp = (data || []).reduce((a, r) => a + Number(r.value_at_price), 0);
        rows = [['Product', 'Qty', 'Value at cost', 'Value at selling price'], ...(data || []).map((r) => [r.product_name, r.qty, r.value_at_cost, r.value_at_price])];
        body.innerHTML = `<div class="kpis"><div class="kpi main"><span>Stock value at cost</span><b>${inr(tc)}</b></div><div class="kpi"><span>At selling price</span><b>${inr(tp)}</b></div></div><div style="margin-top:12px">${tableHTML(rows, [2, 3], 'No stock yet.')}</div>`;
      } else if (tab === 'expiry') {
        const { data, error } = await sb.from('product_batches').select('batch_no,expiry_date,qty_on_hand,purchase_rate,products(name)').gt('qty_on_hand', 0).not('expiry_date', 'is', null).lte('expiry_date', daysAgo(-90)).order('expiry_date'); if (error) throw error;
        rows = [['Product', 'Batch', 'Expiry', 'Qty', 'Value at cost'], ...(data || []).map((b) => [b.products?.name, b.batch_no, b.expiry_date, b.qty_on_hand, r2(b.qty_on_hand * b.purchase_rate)])];
        body.innerHTML = `<p class="muted" style="margin:0 0 8px">Batches expiring in the next 90 days, or already expired.</p>${tableHTML(rows, [4], 'Nothing expiring in the next 90 days.')}`;
      } else {
        const { data, error } = await sb.rpc('report_sales_by', { p_dim: tab, p_from: from, p_to: to }); if (error) throw error;
        const showP = can('reports.profit');
        rows = [[tab === 'day' ? 'Date' : 'Name', 'Qty', 'Sales', ...(showP ? ['Profit'] : [])], ...(data || []).map((r) => [r.label, r.qty, r.sales, ...(showP ? [r.profit] : [])])];
        let chart = '';
        if (tab === 'day') chart = '<div class="card"><div class="chart" id="rchart"></div></div>';
        body.innerHTML = chart + `<div style="margin-top:12px">${tableHTML(tab === 'day' ? [rows[0], ...rows.slice(1).sort((a, b) => a[0] < b[0] ? 1 : -1)] : rows, showP ? [2, 3] : [2], 'No sales in this period.')}</div>`;
        if (tab === 'day') {
          const days = Math.round((new Date(to) - new Date(from)) / 864e5);
          if (days <= 92) barChart($('#rchart'), await dailySeries(from, to), { label: 'Daily sales' });
          else $('#rchart').innerHTML = '<div class="empty">Choose 3 months or less to see the chart.</div>';
        }
      }
    } catch (e) { body.innerHTML = msg('err', friendly(e)); }
    $('#csv').onclick = () => { if (rows.length) downloadCSV(`report-${tab}-${from}-to-${to}.csv`, rows); };
  };
  draw();
};
function tableHTML(rows, moneyCols, empty) {
  const [h, ...b] = rows;
  return `<div class="card scroll" style="padding:0"><table><thead><tr>${h.map((x, i) => `<th class="${i ? 'n' : ''}">${esc(x)}</th>`).join('')}</tr></thead><tbody>
    ${b.length ? b.map((r) => `<tr>${r.map((v, i) => `<td class="${i ? 'n' : ''}">${moneyCols.includes(i) ? inr(v, 2) : esc(v ?? '')}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${h.length}" class="empty">${esc(empty)}</td></tr>`}
  </tbody></table></div>`;
}

// =====================================================================
// OFFERS & FARMING ALERTS (shown on the shop page)
// =====================================================================
VIEWS.offers = async (app) => {
  if (!can('announcements.manage')) return denied(app);
  const { data, error } = await sb.from('announcements').select('id,kind,title_en,title_mr,body_en,body_mr,is_published,expires_at,created_at').order('created_at', { ascending: false });
  if (error) throw error;
  app.innerHTML = `<div class="wrap stack">${head('Offers & farming alerts')}
    <p class="muted" style="margin:0">Published items appear on the shop page for farmers, in Marathi and English.</p>
    <form class="card stack" id="of"><div class="form">
      <label class="f">Type<select id="o_k"><option value="offer">Offer</option><option value="farming_alert">Farming alert</option><option value="new_product">New product</option><option value="general">Notice</option></select></label>
      <label class="f">Show until (optional)<input id="o_x" type="date"></label></div>
      <div class="form"><label class="f">Title (मराठी)<input id="o_tm"></label><label class="f">Title (English)<input id="o_te"></label></div>
      <div class="form"><label class="f">Message (मराठी)<textarea id="o_bm" rows="3"></textarea></label><label class="f">Message (English)<textarea id="o_be" rows="3"></textarea></label></div>
      <label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="o_p" checked> Publish now</label>
      <div id="omsg"></div><button class="btn" type="submit">Save</button></form>
    <div class="stack">${(data || []).map((a) => `<div class="card row between"><div style="flex:1 1 300px"><b>${esc(a.title_mr || a.title_en)}</b><div class="small muted">${esc(a.kind.replace('_', ' '))} · ${fmtDate(a.created_at)}${a.expires_at ? ' · until ' + fmtDate(a.expires_at) : ''}</div></div>
      <div class="row"><span class="tag ${a.is_published ? 'ok' : 'out'}">${a.is_published ? 'Live' : 'Hidden'}</span><button class="btn line sm" type="button" data-tg="${a.id}" data-v="${a.is_published ? 0 : 1}">${a.is_published ? 'Hide' : 'Publish'}</button><button class="btn danger sm" type="button" data-del="${a.id}">Delete</button></div></div>`).join('') || '<div class="empty card">Nothing posted yet.</div>'}</div></div>`;
  $('#of').onsubmit = async (e) => {
    e.preventDefault();
    const tm = $('#o_tm').value.trim(), te = $('#o_te').value.trim();
    if (!tm && !te) { $('#omsg').innerHTML = msg('err', 'Write a title in Marathi or English.'); return; }
    const pub = $('#o_p').checked;
    const { error: er } = await sb.from('announcements').insert({ kind: $('#o_k').value, title_mr: tm || null, title_en: te || tm, body_mr: $('#o_bm').value.trim() || null, body_en: $('#o_be').value.trim() || null,
      is_published: pub, published_at: pub ? new Date().toISOString() : null, expires_at: $('#o_x').value ? $('#o_x').value + 'T23:59:59+05:30' : null });
    if (er) { $('#omsg').innerHTML = msg('err', friendly(er)); return; }
    route_();
  };
  app.querySelectorAll('[data-tg]').forEach((b) => b.onclick = async () => { const v = b.dataset.v === '1'; await sb.from('announcements').update({ is_published: v, published_at: v ? new Date().toISOString() : null }).eq('id', b.dataset.tg); route_(); });
  app.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => { if (b.dataset.sure) { await sb.from('announcements').delete().eq('id', b.dataset.del); route_(); } else { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; } });
};

// =====================================================================
// STAFF management (owner)
// =====================================================================
VIEWS.staff = async (app) => {
  if (S.role !== 'owner') return denied(app);
  const [{ data: people, error }, { data: roles }, { data: logs }] = await Promise.all([
    sb.from('profiles').select('id,full_name,phone,is_active,staff!staff_profile_id_fkey(role_id,joined_on)').eq('role', 'staff').order('full_name'),
    sb.from('roles').select('id,code,name').order('id'),
    sb.from('activity_logs').select('action,entity,details,created_at,actor_id').order('created_at', { ascending: false }).limit(40)
  ]);
  if (error) throw error;
  const roleName = Object.fromEntries((roles || []).map((r) => [r.id, r]));
  const names = Object.fromEntries((people || []).map((p) => [p.id, p.full_name])); names[S.user.id] = 'Owner';
  const call = async (body) => {
    const { data, error: er } = await sb.functions.invoke('admin-staff', { body });
    if (er || data?.error) { let m = data?.error || er.message; try { const j = await er.context.json(); m = j.error || m; } catch {} throw new Error(m); }
    return data;
  };
  app.innerHTML = `<div class="wrap stack">${head('Staff', '<a class="btn line sm" href="#settings">Create staff login</a>')}
    <div id="stm"></div>
    <div class="card scroll" style="padding:0"><table><thead><tr><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>
    ${(people || []).length ? people.map((p) => { const st = Array.isArray(p.staff) ? p.staff[0] : p.staff; return `<tr><td><b>${esc(p.full_name || '—')}</b><div class="small muted">${esc(p.phone || '')}</div></td>
      <td><select data-role="${p.id}" aria-label="Role">${(roles || []).map((r) => `<option value="${r.code}" ${st && st.role_id === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></td>
      <td>${p.is_active ? '<span class="tag ok">Active</span>' : '<span class="tag bad">Disabled</span>'}</td>
      <td style="white-space:nowrap"><button class="btn line sm" type="button" data-act="${p.id}" data-v="${p.is_active ? 0 : 1}">${p.is_active ? 'Disable' : 'Enable'}</button> <button class="btn line sm" type="button" data-pw="${p.id}" data-n="${esc(p.full_name || '')}">Reset password</button></td></tr>`; }).join('') : '<tr><td colspan="4" class="empty">No staff yet. Create logins under Settings.</td></tr>'}
    </tbody></table></div>
    <section class="card stack"><h2 style="font-size:20px">Recent activity</h2><div class="scroll"><table><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>
    ${(logs || []).map((l) => `<tr><td>${esc(new Date(l.created_at).toLocaleString('en-IN'))}</td><td>${esc(names[l.actor_id] || '—')}</td><td>${esc(l.action)}${l.details?.invoice_no ? ' · ' + esc(l.details.invoice_no) : ''}${l.details?.total ? ' · ' + inr(l.details.total) : ''}${l.details?.reason ? ' · ' + esc(l.details.reason) : ''}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">No activity yet.</td></tr>'}
    </tbody></table></div></section></div>`;
  const note = (h) => { $('#stm').innerHTML = h; };
  app.querySelectorAll('[data-role]').forEach((s) => s.onchange = async () => { try { await call({ action: 'set_role', profile_id: s.dataset.role, role_code: s.value }); note(msg('ok', 'Role updated.')); } catch (e) { note(msg('err', e.message)); } });
  app.querySelectorAll('[data-act]').forEach((b) => b.onclick = async () => { try { await call({ action: 'set_active', profile_id: b.dataset.act, active: b.dataset.v === '1' }); route_(); } catch (e) { note(msg('err', e.message)); } });
  app.querySelectorAll('[data-pw]').forEach((b) => b.onclick = () => {
    const dlg = $('#dlg');
    dlg.innerHTML = `<form class="stack" id="pwf"><h2>New password for ${esc(b.dataset.n)}</h2><label class="f">New password (8+ letters & numbers)<input id="pw1" type="text" minlength="8" required></label><div id="pwm"></div>
      <div class="row"><button class="btn" type="submit">Set password</button><button class="btn line" type="button" id="pwx">Close</button></div></form>`;
    dlg.showModal(); $('#pwx').onclick = () => dlg.close();
    $('#pwf').onsubmit = async (e) => { e.preventDefault(); try { await call({ action: 'reset_password', profile_id: b.dataset.pw, password: $('#pw1').value }); dlg.close(); note(msg('ok', 'Password changed. Tell the staff member the new password.')); } catch (er) { $('#pwm').innerHTML = msg('err', er.message); } };
  });
};

// =====================================================================
// MY ACCOUNT: change password
// =====================================================================
VIEWS.account = async (app) => {
  app.innerHTML = `<div class="wrap" style="max-width:520px"><div class="card stack">
    <h1 style="font-size:28px">My account</h1>
    <p style="margin:0"><b>${esc(S.name)}</b><br><span class="muted">${esc(S.user?.email || '')} · ${esc(S.role === 'owner' ? 'Owner' : 'Staff')}</span></p>
    <form class="stack" id="cpw"><h2 style="font-size:20px">Change password</h2>
      <label class="f">New password (8+ characters)<input id="np1" type="password" minlength="8" autocomplete="new-password" required></label>
      <label class="f">Type it again<input id="np2" type="password" minlength="8" autocomplete="new-password" required></label>
      <div id="cpm"></div><button class="btn" type="submit">Change password</button></form>
    ${can('stock.adjust') ? '<a class="btn line" href="#stockupdate">Update stock</a>' : ''}
    <p class="small muted" style="margin:0">This device: ${pendingCount() ? pendingCount() + ' item(s) waiting to sync. ' : 'everything synced. '}<a href="#sync">Sync status</a></p>
  </div></div>`;
  $('#cpw').onsubmit = async (e) => {
    e.preventDefault();
    if ($('#np1').value !== $('#np2').value) { $('#cpm').innerHTML = msg('err', 'The two passwords do not match.'); return; }
    const { error } = await sb.auth.updateUser({ password: $('#np1').value });
    $('#cpm').innerHTML = error ? msg('err', friendly(error)) : msg('ok', 'Password changed. Use the new password next time you log in.');
    if (!error) $('#cpw').reset();
  };
};

// =====================================================================
// boot
// =====================================================================
// =====================================================================
// FARMER ACCOUNTS: register & login with mobile number + password
// =====================================================================
const farmerEmail = (m) => `${m}@farmer.shambhuraj-krushi.app`;
const cleanMobile = (v) => String(v || '').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
const L = (mr, en) => (S.lang === 'mr' ? mr : en);
async function afterFarmerLogin() {
  await K.loadMe(); refreshCustomerCache();
  const next = store.get('ksk.after', null); store.set('ksk.after', null);
  location.hash = K.isStaff() ? '#dashboard' : (next || '#chat');
  route_(); startLive();
}
VIEWS.farmerlogin = async (app) => {
  if (S.user) { location.hash = K.isStaff() ? '#dashboard' : '#chat'; return; }
  const draw = (note = '') => {
    app.innerHTML = `<div class="wrap" style="max-width:460px"><form class="card stack" id="fl">
      <h1 style="font-size:28px">${L('शेतकरी लॉगिन', 'Farmer login')}</h1>
      <p class="muted small" style="margin:0">${L('दुकानाशी चॅट करा, ऑर्डरबद्दल विचारा, तुमची बिले व बाकी पहा.', 'Chat with the shop, ask about products, see your bills and dues.')}</p>
      <div id="flm">${note}</div>
      <label class="f">${L('मोबाईल नंबर', 'Mobile number')}<input id="fm" inputmode="numeric" autocomplete="tel" maxlength="20" required placeholder="98XXXXXXXX"></label>
      <label class="f">${L('पासवर्ड', 'Password')}<input id="fp" type="password" autocomplete="current-password" required></label>
      <button class="btn" type="submit">${L('लॉगिन', 'Login')}</button>
      <div class="card" style="background:var(--soft);border:0;padding:12px"><b>${L('नवीन शेतकरी?', 'New farmer?')}</b> <a href="#register">${L('येथे नोंदणी करा', 'Register here')}</a></div>
      <p class="small muted" style="margin:0">${L('दुकानाचे मालक / कर्मचारी:', 'Shop owner / staff:')} <a href="#login">${esc(K.t('login'))}</a></p>
    </form></div>`;
    $('#fl').onsubmit = async (e) => {
      e.preventDefault();
      const m = cleanMobile($('#fm').value);
      if (!/^[6-9]\d{9}$/.test(m)) { $('#flm').innerHTML = msg('err', L('10 अंकी मोबाईल नंबर टाका.', 'Enter your 10-digit mobile number.')); return; }
      const { error } = await sb.auth.signInWithPassword({ email: farmerEmail(m), password: $('#fp').value });
      if (error) { $('#flm').innerHTML = (msg('err', /Invalid login/i.test(error.message) ? L('मोबाईल नंबर किंवा पासवर्ड चुकीचा आहे.', 'Wrong mobile number or password.') : friendly(error))); return; }
      afterFarmerLogin();
    };
  };
  draw();
};
VIEWS.register = async (app) => {
  if (S.user) { location.hash = '#chat'; return; }
  const draw = (note = '') => {
    app.innerHTML = `<div class="wrap" style="max-width:460px"><form class="card stack" id="rf">
      <h1 style="font-size:28px">${L('शेतकरी नोंदणी', 'Farmer registration')}</h1>
      <p class="muted small" style="margin:0">${L('हे खाते फक्त शेतकरी / ग्राहकांसाठी आहे. ईमेल लागत नाही.', 'This account is only for farmers / customers. No email needed.')}</p>
      <div id="rfm">${note}</div>
      <label class="f">${L('पूर्ण नाव', 'Full name')}<input id="rn" autocomplete="name" required></label>
      <label class="f">${L('मोबाईल नंबर', 'Mobile number')}<input id="rm" inputmode="numeric" autocomplete="tel" maxlength="20" required placeholder="98XXXXXXXX"></label>
      <label class="f">${L('गाव', 'Village')}<input id="rv" autocomplete="address-level2"></label>
      <label class="f">${L('पासवर्ड (किमान 6 अक्षरे)', 'Password (6+ characters)')}<input id="rp" type="password" minlength="6" autocomplete="new-password" required></label>
      <label class="f">${L('पासवर्ड पुन्हा टाका', 'Type password again')}<input id="rp2" type="password" minlength="6" autocomplete="new-password" required></label>
      <button class="btn" type="submit">${L('नोंदणी करा', 'Register')}</button>
      <p class="small muted" style="margin:0">${L('आधीच नोंदणी केली आहे?', 'Already registered?')} <a href="#farmerlogin">${L('लॉगिन', 'Login')}</a></p>
    </form></div>`;
    $('#rf').onsubmit = async (e) => {
      e.preventDefault();
      const m = cleanMobile($('#rm').value), pw = $('#rp').value;
      if (!/^[6-9]\d{9}$/.test(m)) { $('#rfm').innerHTML = msg('err', L('10 अंकी मोबाईल नंबर टाका.', 'Enter a valid 10-digit mobile number.')); return; }
      if (pw !== $('#rp2').value) { $('#rfm').innerHTML = msg('err', L('दोन्ही पासवर्ड सारखे नाहीत.', 'The two passwords do not match.')); return; }
      const btn = $('#rf button[type=submit]'); btn.disabled = true; btn.textContent = L('नोंदणी होत आहे…', 'Registering…');
      const { data, error } = await sb.functions.invoke('farmer-signup', { body: { name: $('#rn').value.trim(), mobile: m, village: $('#rv').value.trim(), password: pw } });
      if (error || data?.error) {
        let em = data?.error || error.message; try { const j = await error.context.json(); em = j.error || em; } catch {}
        btn.disabled = false; btn.textContent = L('नोंदणी करा', 'Register'); $('#rfm').innerHTML = msg('err', em); return;
      }
      const { error: le } = await sb.auth.signInWithPassword({ email: farmerEmail(m), password: pw });
      if (le) { location.hash = '#farmerlogin'; return; }
      afterFarmerLogin();
    };
  };
  draw();
};

// =====================================================================
// CHAT — farmers ↔ shop, live
// =====================================================================
let chan = null, threadsChan = null, pollT = null;
function stopChan() { if (chan) { try { sb.removeChannel(chan); } catch {} chan = null; } clearInterval(pollT); pollT = null; }
addEventListener('hashchange', stopChan);
const pname = (id) => { const p = S.products.find((x) => x.id === id); return p ? (S.lang === 'mr' && p.name_mr ? p.name_mr : p.name) : ''; };
const tm = (s) => new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const chatCss = document.createElement('style');
chatCss.textContent = `
.chatbox{display:flex;flex-direction:column;height:min(72vh,680px);background:var(--card);border:1px solid var(--line);border-radius:18px;overflow:hidden}
.chathead{padding:12px 16px;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:10px}
.msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:8px;background:var(--bg)}
.bub{max-width:80%;padding:8px 12px;border-radius:16px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}
.bub.me{align-self:flex-end;background:var(--forest);color:#fff;border-bottom-right-radius:4px}
.bub.them{align-self:flex-start;background:var(--card);border:1px solid var(--line);border-bottom-left-radius:4px}
.bub small{display:block;font-size:11px;opacity:.75;margin-top:2px}
.bub .pr{display:block;font-size:12px;font-weight:700;margin-bottom:2px;opacity:.9}
.composer{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line);background:var(--card)}
.composer textarea{flex:1;resize:none;border:1px solid #C9D6C6;border-radius:12px;padding:10px 12px;font-size:16px;min-height:46px;max-height:120px}
.thr{display:flex;gap:10px;align-items:center;padding:12px 14px;border-top:1px solid var(--line);text-decoration:none;color:inherit}
.thr:hover,.thr.on{background:var(--soft)}
.thr .av{width:40px;height:40px;border-radius:50%;background:var(--soft);display:grid;place-items:center;font-weight:800;color:var(--forest);flex:none}
.badge{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:var(--gold);color:#004B16;font-size:12px;font-weight:800;margin-left:6px}
.inbox{display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:16px}
@media(max-width:760px){.inbox{grid-template-columns:minmax(0,1fr)}.inbox.open .tlist{display:none}.inbox:not(.open) .tview{display:none}}
html[data-theme=dark] .thr .av{color:#86E09A}
#chatFab{position:fixed;right:max(16px,env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:20;display:flex;align-items:center;gap:8px;height:56px;padding:0 20px 0 16px;border-radius:999px;background:var(--gold);color:#004B16;font-weight:800;font-size:16px;text-decoration:none;box-shadow:0 6px 18px rgba(0,0,0,.22)}
#chatFab:hover{background:#FFE34D}
`;
document.head.appendChild(chatCss);

function bubbles(msgs, shopSide) {
  if (!msgs.length) return `<div class="empty">${shopSide ? 'No messages yet.' : L('दुकानाला तुमचा प्रश्न विचारा — उत्पादन, किंमत, स्टॉक किंवा पिकाबद्दल.', 'Ask the shop anything — products, prices, stock or your crop.')}</div>`;
  return msgs.map((m) => {
    const mine = shopSide ? m.from_shop : !m.from_shop;
    return `<div class="bub ${mine ? 'me' : 'them'}">${m.product_id && pname(m.product_id) ? `<span class="pr">🌱 ${esc(pname(m.product_id))}</span>` : ''}${esc(m.body)}<small>${!mine && !shopSide ? 'शंभुराज कृषीसेवा केंद्र · ' : ''}${tm(m.created_at)}</small></div>`;
  }).join('');
}
function composer(ph) {
  return `<form class="composer" id="cmp"><label class="sr" for="cmt" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">${esc(ph)}</label>
    <textarea id="cmt" rows="1" placeholder="${esc(ph)}" maxlength="2000"></textarea>
    <button class="btn" type="submit" aria-label="Send"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/></svg></button></form>`;
}
function liveThread(threadId, onNew) {
  stopChan();
  if (threadId) {
    chan = sb.channel('chat-' + threadId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `thread_id=eq.${threadId}` }, (p) => onNew(p.new))
      .subscribe();
  }
  pollT = setInterval(() => onNew(null), 15000); // fallback if live updates are blocked
}

// farmer side
VIEWS.chat = async (app) => {
  if (!S.user) { store.set('ksk.after', location.hash || '#chat'); location.hash = '#farmerlogin'; return; }
  if (K.isStaff()) { location.hash = '#chats'; return; }
  if (!S.products.length) { try { await K.loadProducts(); } catch {} }
  const parts = location.hash.split('/'); const askP = parts[1] === 'p' ? parts[2] : null;
  let { data: th } = await sb.from('chat_threads').select('id').eq('farmer_id', S.user.id).maybeSingle();
  let msgs = [];
  const load = async () => {
    if (!th) return;
    const { data } = await sb.from('chat_messages').select('id,from_shop,body,product_id,created_at').eq('thread_id', th.id).order('id').limit(300);
    msgs = data || [];
  };
  await load();
  app.innerHTML = `<div class="wrap" style="max-width:760px"><div class="chatbox">
    <div class="chathead"><span class="mark" style="width:36px;height:36px;border-radius:10px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#004B16" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 21V11"/><path d="M12 11C12 7 9 4 4 4c0 5 3 7 8 7z"/><path d="M12 13c0-4 3-7 8-7 0 5-3 7-8 7z"/></svg></span>
      <div><b>शंभुराज कृषीसेवा केंद्र</b><div class="small muted">${L('दुकानाच्या वेळेत उत्तर मिळेल', 'Replies during shop hours')}</div></div></div>
    ${askP && pname(askP) ? `<div class="msg ok" style="margin:10px 14px 0;border-radius:12px">🌱 ${esc(pname(askP))} — ${L('याबद्दल विचारत आहात', 'you are asking about this')}</div>` : ''}
    <div class="msgs" id="msgs" aria-live="polite">${bubbles(msgs, false)}</div>
    ${composer(L('संदेश लिहा…', 'Type a message…'))}</div>
    <p class="small muted">${L('तातडीचे असल्यास WhatsApp करा:', 'Urgent? WhatsApp:')} <a href="https://wa.me/${SHOP_WA}" target="_blank" rel="noopener">+91 85520 11297</a></p></div>`;
  const box = $('#msgs'); box.scrollTop = box.scrollHeight;
  if (askP && pname(askP)) $('#cmt').value = L(`नमस्कार, ${pname(askP)} बद्दल माहिती हवी आहे. `, `Hello, I want to know about ${pname(askP)}. `);
  const refresh = async (row) => {
    if (row) { if (!msgs.find((m) => m.id === row.id)) msgs.push(row); } else await load();
    const b = $('#msgs'); if (!b) return; const atEnd = b.scrollHeight - b.scrollTop - b.clientHeight < 80;
    b.innerHTML = bubbles(msgs, false); if (atEnd || row) b.scrollTop = b.scrollHeight;
    if (th) sb.rpc('mark_chat_read', { p_thread: th.id });
  };
  if (th) { sb.rpc('mark_chat_read', { p_thread: th.id }).then(updateBadges); liveThread(th.id, refresh); }
  const send = async () => {
    const t = $('#cmt').value.trim(); if (!t) return;
    const btn = $('#cmp button'); btn.disabled = true;
    const { data, error } = await sb.rpc('send_chat_message', { p_body: t, p_thread: null, p_product: askP && msgs.every((m) => m.product_id !== askP) ? askP : null });
    btn.disabled = false;
    if (error) { $('#msgs').insertAdjacentHTML('beforeend', msg('err', friendly(error))); return; }
    $('#cmt').value = '';
    if (!th) { th = { id: data.thread_id }; liveThread(th.id, refresh); }
    await refresh(null);
  };
  $('#cmp').onsubmit = (e) => { e.preventDefault(); send(); };
  $('#cmt').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); send(); } };
};

// shop side inbox
VIEWS.chats = async (app) => {
  if (!can('enquiries.manage')) return denied(app);
  if (!S.products.length) { try { await K.loadProducts(); } catch {} }
  const open = location.hash.split('/')[1] || null;
  const { data: threads, error } = await sb.from('chat_threads').select('id,farmer_id,last_message,last_message_at,unread_shop,profiles(full_name,phone)').order('last_message_at', { ascending: false }).limit(200);
  if (error) throw error;
  const cur = (threads || []).find((t) => t.id === open);
  app.innerHTML = `<div class="wrap stack">${head('Chats')}
    <div class="inbox ${cur ? 'open' : ''}">
      <div class="card tlist" style="padding:0;overflow:hidden">
        ${(threads || []).length ? threads.map((t) => { const n = t.profiles?.full_name || t.profiles?.phone || 'Farmer'; return `<a class="thr ${t.id === open ? 'on' : ''}" href="#chats/${t.id}">
          <span class="av" aria-hidden="true">${esc(n.trim().charAt(0).toUpperCase())}</span>
          <span style="flex:1;min-width:0"><b>${esc(n)}</b>${t.unread_shop ? `<span class="badge">${t.unread_shop}</span>` : ''}<span class="small muted" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.last_message || '')}</span></span>
          <span class="small muted" style="white-space:nowrap">${tm(t.last_message_at)}</span></a>`; }).join('') : '<div class="empty">No chats yet. When farmers message the shop from the app, they appear here.</div>'}
      </div>
      <div class="tview">${cur ? '<div class="chatbox" id="cv"></div>' : '<div class="card empty">Choose a chat on the left.</div>'}</div>
    </div></div>`;
  if (!cur) return;
  const n = cur.profiles?.full_name || 'Farmer', ph = cur.profiles?.phone || '';
  let msgs = [];
  const load = async () => { const { data } = await sb.from('chat_messages').select('id,from_shop,body,product_id,created_at').eq('thread_id', cur.id).order('id').limit(400); msgs = data || []; };
  await load();
  $('#cv').innerHTML = `<div class="chathead"><a class="btn line sm" href="#chats" aria-label="Back to chats">←</a><span class="av" style="width:36px;height:36px;border-radius:50%;background:var(--soft);display:grid;place-items:center;font-weight:800">${esc(n.charAt(0).toUpperCase())}</span>
      <div style="flex:1;min-width:0"><b>${esc(n)}</b><div class="small muted">${esc(ph)}</div></div>
      ${ph ? `<a class="btn line sm" href="https://wa.me/91${esc(ph)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}</div>
    <div class="msgs" id="msgs" aria-live="polite">${bubbles(msgs, true)}</div>${composer('Reply to ' + n + '…')}`;
  const box = $('#msgs'); box.scrollTop = box.scrollHeight;
  sb.rpc('mark_chat_read', { p_thread: cur.id }).then(updateBadges);
  const refresh = async (row) => {
    if (row) { if (!msgs.find((m) => m.id === row.id)) msgs.push(row); } else await load();
    const b = $('#msgs'); if (!b) return; b.innerHTML = bubbles(msgs, true); b.scrollTop = b.scrollHeight;
    sb.rpc('mark_chat_read', { p_thread: cur.id });
  };
  liveThread(cur.id, refresh);
  const send = async () => {
    const t = $('#cmt').value.trim(); if (!t) return;
    const btn = $('#cmp button'); btn.disabled = true;
    const { error: er } = await sb.rpc('send_chat_message', { p_body: t, p_thread: cur.id, p_product: null });
    btn.disabled = false;
    if (er) { $('#msgs').insertAdjacentHTML('beforeend', msg('err', friendly(er))); return; }
    $('#cmt').value = ''; await refresh(null);
  };
  $('#cmp').onsubmit = (e) => { e.preventDefault(); send(); };
  $('#cmt').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); send(); } };
};

// unread badges in the menu, kept live
async function updateBadges() {
  if (!S.user) return;
  const shop = can('enquiries.manage');
  if (!shop && K.isStaff()) return;
  try {
    const { data } = await sb.from('chat_threads').select('unread_shop,unread_farmer');
    const n = (data || []).reduce((a, t) => a + (shop ? t.unread_shop : t.unread_farmer), 0);
    const link = document.querySelector(`#nav a[href="${shop ? '#chats' : '#chat'}"]`);
    if (link) { link.querySelector('.badge')?.remove(); if (n) link.insertAdjacentHTML('beforeend', `<span class="badge">${n}</span>`); }
  } catch {}
}
function startLive() {
  if (!S.user || threadsChan) return;
  threadsChan = sb.channel('ksk-threads')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_threads' }, () => {
      updateBadges();
      if (location.hash === '#chats') route_();
    }).subscribe();
}
addEventListener('hashchange', () => setTimeout(updateBadges, 300));
addEventListener('hashchange', () => { const f = $('#chatFab'); if (f) f.hidden = !['', '#', '#home'].includes(location.hash) || K.isStaff(); });
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && threadsChan) { try { sb.removeChannel(threadsChan); } catch {} threadsChan = null; stopChan(); } });

// =====================================================================
// FARMER: my bills & dues
// =====================================================================
VIEWS.mine = async (app) => {
  if (!S.user) { store.set('ksk.after', '#mine'); location.hash = '#farmerlogin'; return; }
  if (K.isStaff()) { location.hash = '#account'; return; }
  const { data: cust } = await sb.from('customer_balances').select('customer_id,name,village,mobile,outstanding').maybeSingle();
  let sales = [];
  if (cust) { const { data } = await sb.from('sales').select('id,sale_date,grand_total,paid_amount,credit_amount,status,invoices(invoice_no,doc_type)').order('sale_date', { ascending: false }).limit(50); sales = data || []; }
  app.innerHTML = `<div class="wrap stack" style="max-width:760px">
    <h1 style="font-size:28px">${esc(S.name || L('माझे खाते', 'My account'))}</h1>
    ${cust ? `<div class="kpis"><div class="kpi ${Number(cust.outstanding) > 0 ? '' : 'main'}"><span>${L('बाकी रक्कम', 'Balance due')}</span><b style="${Number(cust.outstanding) > 0 ? 'color:var(--warn)' : ''}">${inr(cust.outstanding)}</b></div>
      <div class="kpi"><span>${L('गाव · मोबाईल', 'Village · mobile')}</span><b style="font-size:18px">${esc([cust.village, cust.mobile].filter(Boolean).join(' · ') || '—')}</b></div></div>
      <section class="card scroll" style="padding:0"><table><thead><tr><th>${L('तारीख', 'Date')}</th><th>${L('बिल नं.', 'Bill no.')}</th><th class="n">${L('एकूण', 'Total')}</th><th class="n">${L('उधार', 'Credit')}</th></tr></thead><tbody>
      ${sales.length ? sales.map((s) => { const inv = (s.invoices || []).find((i) => i.doc_type !== 'credit_note'); return `<tr><td>${fmtDate(s.sale_date)}</td><td>${esc(inv?.invoice_no || '')}${s.status === 'cancelled' ? ' <span class="tag bad">' + L('रद्द', 'Cancelled') + '</span>' : ''}</td><td class="n">${inr(s.grand_total)}</td><td class="n">${Number(s.credit_amount) ? inr(s.credit_amount) : '—'}</td></tr>`; }).join('') : `<tr><td colspan="4" class="empty">${L('अजून बिले नाहीत.', 'No bills yet.')}</td></tr>`}
      </tbody></table></section>`
    : msg('warn', L('तुमचे खाते दुकानाच्या नोंदीशी अजून जोडलेले नाही. पुढच्या खरेदीला दुकान ते जोडेल.', 'Your account is not linked to the shop’s records yet. The shop will link it on your next visit.'))}
    <form class="card stack" id="fpw"><h2 style="font-size:20px">${L('पासवर्ड बदला', 'Change password')}</h2>
      <label class="f">${L('नवीन पासवर्ड', 'New password')}<input id="fp1" type="password" minlength="6" autocomplete="new-password" required></label>
      <div id="fpm"></div><button class="btn" type="submit">${L('बदला', 'Change')}</button></form>
  </div>`;
  $('#fpw').onsubmit = async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: $('#fp1').value });
    $('#fpm').innerHTML = error ? msg('err', friendly(error)) : msg('ok', L('पासवर्ड बदलला.', 'Password changed.'));
  };
};

// ---------- Day / Night switch ----------
function themeButton() {
  const cur = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  let b = $('#themeBtn');
  if (!b) { b = document.createElement('button'); b.id = 'themeBtn'; b.type = 'button'; b.className = 'pill theme-btn'; const net = $('#net'); net.parentNode.insertBefore(b, net); }
  const mr = S.lang === 'mr';
  b.innerHTML = cur === 'dark'
    ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFD700" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><span>${mr ? 'दिवस' : 'Day'}</span>`
    : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFD700" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg><span>${mr ? 'रात्र' : 'Night'}</span>`;
  b.setAttribute('aria-label', cur === 'dark' ? 'Switch to day mode' : 'Switch to night mode');
  b.onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next; store.set('ksk.theme', next);
    const mc = document.querySelector('meta[name=theme-color]'); if (mc) mc.content = next === 'dark' ? '#08240F' : '#004B16';
    themeButton();
  };
}
addEventListener('hashchange', () => setTimeout(themeButton, 0));

(async () => {
  themeButton();
  await K.boot();
  themeButton();
  startLive(); updateBadges();
  updatePill();
  refreshCustomerCache();
  syncOutbox();
})();
}
