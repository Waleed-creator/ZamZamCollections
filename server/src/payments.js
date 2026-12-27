// Direct wallet payments. Providers: "mock" (simulated, for testing) and "jazzcash" (MWALLET REST API v2.0).
// The customer types their own wallet number; they approve the payment on their phone with their MPIN.
const crypto = require('crypto');
const db = require('./db');
const mail = require('./mailer');
const { getSettings } = require('./settings');
const { changeOrder } = require('./inventory');

const mock = new Map();
const ptTime = (addMin = 0) => {                       // Pakistan time, yyyyMMddHHmmss
  const d = new Date(Date.now() + 5 * 3600e3 + addMin * 60e3), p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
};
// JazzCash signature: HMAC-SHA256 over the integrity salt + non-empty pp_ values sorted by field name, joined with "&"
const sign = (fields, salt) => {
  const keys = Object.keys(fields).filter((k) => k !== 'pp_SecureHash' && fields[k] !== '' && fields[k] != null).sort();
  return crypto.createHmac('sha256', salt).update([salt, ...keys.map((k) => fields[k])].join('&')).digest('hex').toUpperCase();
};
const jcBase = (j) => (j.baseUrl || (j.env === 'live' ? 'https://payments.jazzcash.com.pk' : 'https://sandbox.jazzcash.com.pk')).replace(/\/$/, '');
async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error('Payment service unavailable');
  const t = await r.text();
  try { return JSON.parse(t); } catch { console.error('JazzCash non-JSON response:', r.status, t.slice(0, 200)); throw new Error('The payment service sent an unexpected reply. Please try again.'); }
}

function prepare(mobile, gateway) {
  return {
    provider: 'jazzcash', environment: gateway.env, merchantId: gateway.merchantId || '',
    txnRef: (gateway.env === 'mock' ? 'MOCK' : 'T') + Date.now().toString(36).toUpperCase() + crypto.randomBytes(5).toString('hex'),
    pollToken: crypto.randomBytes(12).toString('hex'), payerMobile: mobile, state: 'pending', message: 'Waiting for payment confirmation'
  };
}

async function charge(order, payer, j) {
  const txnRef = order.payment.txnRef;
  if (txnRef.startsWith('MOCK')) {
    mock.set(txnRef, { at: Date.now(), mobile: payer.mobile });
    return { state: 'pending', txnRef, message: 'Waiting for approval on your phone (TEST MODE)' };
  }
  const ref = order.number.replace(/[^A-Za-z0-9]/g, '');
  const f = { pp_Language: 'EN', pp_MerchantID: j.merchantId, pp_SubMerchantID: '', pp_Password: j.password, pp_TxnRefNo: txnRef,
    pp_MobileNumber: payer.mobile, pp_CNIC: payer.cnic, pp_Amount: String(Math.round(order.total * 100)), pp_DiscountedAmount: '', pp_TxnType: 'MWALLET', pp_TxnCurrency: 'PKR',
    pp_TxnDateTime: ptTime(), pp_BillReference: ref, pp_Description: 'Order' + ref, pp_TxnExpiryDateTime: ptTime(60), ppmpf_1: '', ppmpf_2: '', ppmpf_3: '', ppmpf_4: '', ppmpf_5: '' };
  f.pp_SecureHash = sign(f, j.salt);
  const r = await post(jcBase(j) + '/ApplicationAPI/API/2.0/Purchase/DoMWalletTransaction', f);
  const code = String(r.pp_ResponseCode || '');
  if (code === '000') return { state: 'paid', txnRef: f.pp_TxnRefNo, message: r.pp_ResponseMessage || 'Paid' };
  // Explicit declines in the JazzCash Merchant Integration Guide, Appendix on response codes.
  if (['402', '404', '405'].includes(code)) {
    return { state: 'failed', message: r.pp_ResponseMessage || 'Payment was declined' };
  }
  // Pending, technical errors and unrecognised outcomes require an inquiry using the saved reference.
  return { state: 'pending', message: 'Waiting for confirmation from JazzCash' };
}

async function inquire(order) {
  const j = (await getSettings()).payments.jazzcash, txnRef = order.payment?.txnRef;
  if (!txnRef) return { state: 'pending', message: 'Waiting for the payment service' };      // Older orders without a reference need manual reconciliation.
  const saved = order.payment;
  if ((saved.environment && saved.environment !== j.env) || (saved.merchantId && saved.merchantId !== j.merchantId)) {
    return { state: 'pending', message: 'Re-check this payment with the original JazzCash merchant settings' };
  }
  if (txnRef.startsWith('MOCK')) {
    if (process.env.NODE_ENV === 'production') return { state: 'pending', message: 'Test payment requires manual review' };
    const m = mock.get(txnRef) || { at: Date.parse(order.createdAt), mobile: order.payment.payerMobile || '' };
    if (Date.now() - m.at < 4000) return { state: 'pending', message: 'Waiting for approval on your phone (TEST MODE)' };
    return String(m.mobile).endsWith('0') ? { state: 'failed', message: 'Payment declined (test number ending in 0)' } : { state: 'paid', message: 'Paid (TEST MODE)' };
  }
  try {
    const f = { pp_TxnRefNo: txnRef, pp_MerchantID: j.merchantId, pp_Password: j.password };
    f.pp_SecureHash = sign(f, j.salt);
    const r = await post(jcBase(j) + '/ApplicationAPI/API/PaymentInquiry/Inquire', f);
    const pc = String(r.pp_PaymentResponseCode || ''), st = String(r.pp_Status || '').toLowerCase();
    if (st === 'completed' || (!st && pc === '000')) return { state: 'paid', message: 'Paid' };
    if (st === 'failed' || st === 'cancelled' || st === 'expired') return { state: 'failed', message: r.pp_PaymentResponseMessage || r.pp_ResponseMessage || 'Payment failed' };
    return { state: 'pending', message: 'Waiting for approval' };
  } catch (e) { console.error('JazzCash inquiry error:', e.message); return { state: 'pending', message: 'Checking payment…' }; }
}

// Apply a payment result to an order that is waiting for wallet approval
async function settle(order, result) {
  if (order.paymentStatus !== 'awaiting') return order;
  if (result.state === 'pending') return (await db.col('orders').get(order.id)) || order;
  const paid = result.state === 'paid', updatedAt = new Date().toISOString();
  const { before, after } = await changeOrder(order.id, (o) => {
    if (o.paymentStatus !== 'awaiting') return null;                 // already settled by another check
    if (paid) return { paymentStatus: 'paid', payment: { ...o.payment, state: 'paid', message: result.message || '' }, updatedAt };
    return { paymentStatus: 'failed', status: 'cancelled', payment: { ...o.payment, state: 'failed', message: result.message || 'Payment was declined' }, updatedAt };   // cancelling gives the stock back
  });
  if (paid && before.paymentStatus === 'awaiting') mail.orderPlaced(after);
  return after;
}
async function check(order) { return order.paymentStatus === 'awaiting' ? settle(order, await inquire(order)) : order; }
async function sweep() {
  try { for (const o of (await db.col('orders').where('paymentStatus', 'awaiting'))) await check(o); } catch (e) { console.error('Payment sweep failed:', e.message); }
}
module.exports = { prepare, charge, inquire, settle, check, sweep, sign };