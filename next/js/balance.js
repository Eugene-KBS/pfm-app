/* 手動餘額 (2.2.0, 2026-12-18): type the balance the bank's own app shows; the daily update (tools/pfm_inbox.py bal_set) files it
   with its date.  On the overview, each account shows whichever figure is newer: the hand-entered one or the bank's (statement,
   export); on the same day the bank's figure wins.  Rendered with el()/textContent only.
     bal_set {account, value, as_of}   value: whole NT$ 0..2,000,000,000; as_of: today back to 60 days (same limits as pfm_inbox) */
import { el, group, amt, md, todayIso, daysUntil, clockMark, row } from './util.js';
import { openSheet } from './sheet.js';
import { S, queueCmd, pendingView } from './data.js';
import { bad, parseInt0, checkDay, textInput, dateInput, fieldOf, errBox, showError, clearError, keyboardAssist, blurActive } from './advisor_settings.js';

const MAX = 2000000000, DAYS = 60;
const cash = () => (S.data && S.data.cash) || null;
export const editable = () => (cash() && Array.isArray(cash().editable) ? cash().editable : []);
export const pendingBal = (k) => pendingView().bal[k] || null;
const itemOf = (k) => ((cash() && cash().items) || []).find((x) => x.k === k) || null;
const nameOf = (k) => (editable().find((x) => x.k === k) || itemOf(k) || { name: k }).name;

function check(vs, ds) {
  const v = parseInt0(vs);
  if (v.empty) return bad('value', '請填入目前餘額（元）');
  if (v.notInt) return bad('value', '餘額請填整數（元），不要有小數、單位或文字');
  if (v.n > MAX) return bad('value', '餘額需介於 0 到 20 億元之間');
  const d = checkDay(ds, '餘額日期');
  if (d.error) return bad('date', d.error);
  if (daysUntil(d.day) < -DAYS) return bad('date', `只能填 ${DAYS} 天內的餘額；更早的請等對帳單`);
  return { value: v.n, as_of: d.day };
}

/* One account: the current figure (and where it came from), then the form. */
export function openBalanceSheet(k) {
  if (!editable().some((x) => x.k === k)) return;
  const name = nameOf(k), it = itemOf(k), p = pendingBal(k);
  const err = errBox();
  const inputs = {
    value: textInput({ label: '目前餘額（元）', value: p ? p.value : '', placeholder: '填入整數（元）', money: true, name: 'value', oninput: () => clearError(err, inputs) }),
    date: dateInput(todayIso(), '餘額日期', () => clearError(err, inputs)),
  };
  let sh;
  const submit = (e) => {
    e.preventDefault();
    const r = check(inputs.value.value, inputs.date.value);
    if (r.error) { showError(err, inputs, r); return; }
    blurActive();
    queueCmd({ bal_set: { account: k, value: r.value, as_of: r.as_of } }, `${name}餘額已送出`);
    sh.close();
  };
  const now = p
    ? el('div', { class: 'card pad advs-cur' }, el('div', { class: 'advs-l' }, '待生效的餘額'),
      el('div', { class: 'advs-curv' }, el('span', { class: 'cur' }, 'NT$'), amt(p.value), clockMark()), el('div', { class: 'advs-h' }, `${md(p.as_of)} 手動`))
    : it ? el('div', { class: 'card pad advs-cur' }, el('div', { class: 'advs-l' }, '現在顯示的餘額'),
      el('div', { class: 'advs-curv' }, el('span', { class: 'cur' }, 'NT$'), amt(it.amount)),
      el('div', { class: 'advs-h' }, it.as_of ? `${md(it.as_of)} ${it.manual ? '手動填寫' : '銀行資料'}` : '')) : null;
  sh = openSheet({ title: '更新目前餘額', body: () => [
    group(name, [now,
      el('form', { class: 'card advs-form', novalidate: true, onsubmit: submit },
        fieldOf('目前餘額（元）', inputs.value, '照銀行 App 上看到的數字填，整數'),
        fieldOf('餘額日期', inputs.date, `今天或 ${DAYS} 天內`),
        err, el('button', { class: 'btn', type: 'submit' }, '送出'))],
    { foot: '明早更新後生效。之後對帳單或匯出檔的日期比你填的新，就改顯示銀行的數字。' }),
  ] });
  keyboardAssist(sh.body);
}

/* Pick an account (also the ones that have no figure yet, e.g. a bank that only has statements in the ledger). */
export function openBalancePicker() {
  const list = editable();
  if (!list.length) { openSheet({ title: '更新目前餘額', body: [group(null, el('div', { class: 'card empty' }, '資料更新後就會出現'))] }); return; }
  const pv = pendingView().bal;
  let sh;
  sh = openSheet({ title: '更新目前餘額', body: () => [
    group('選一個帳戶', el('ul', { class: 'list' }, list.map((x) => {
      const it = itemOf(x.k), p = pv[x.k];
      const sub = p ? `待生效 ${md(p.as_of)}` : it && it.as_of ? `${md(it.as_of)} ${it.manual ? '手動' : '銀行資料'}` : '還沒有餘額';
      return row({ title: x.name, sub, value: p ? [amt(p.value), clockMark()] : it ? amt(it.amount) : null, chevron: true,
        onClick: () => { sh.close(); openBalanceSheet(x.k); } });
    }))),
  ] });
}
