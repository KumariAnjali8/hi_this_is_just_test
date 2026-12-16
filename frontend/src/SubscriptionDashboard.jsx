import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { getApiError, subscriptionsApi } from './subscriptionsApi.js';
import AppNavigation from './AppNavigation.jsx';

const CYCLES = ['monthly', 'quarterly', 'yearly'];
const STATUSES = ['active', 'cancellation_scheduled', 'cancelled', 'expired'];
const CATEGORIES = ['Entertainment', 'Streaming', 'Finance', 'Productivity', 'Utilities', 'Health', 'Other'];
const EMPTY_FORM = {
  name: '', category: '', amount: '', currency: 'INR', billingCycle: 'monthly',
  startDate: new Date().toISOString().slice(0, 10), nextPaymentDate: '',
  autoPayEnabled: false, paymentMethod: '', status: 'active',
};

function formatMoney(amount, currency) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return `${currency} ${Number(amount).toFixed(2)}`;
  }
}

function formatDate(value) {
  if (!value) return 'Not scheduled';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

function readable(value) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function SubscriptionForm({ initial, onClose, onSave }) {
  const [values, setValues] = useState(() => initial ? {
    ...initial,
    startDate: initial.startDate?.slice(0, 10) || '',
    nextPaymentDate: initial.nextPaymentDate?.slice(0, 10) || '',
    paymentMethod: initial.paymentMethod || '',
  } : EMPTY_FORM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const editing = Boolean(initial);

  function update(event) {
    const { name, value, type, checked } = event.target;
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        name: values.name,
        category: values.category,
        amount: Number(values.amount),
        currency: values.currency,
        billingCycle: values.billingCycle,
        startDate: values.startDate,
        nextPaymentDate: values.nextPaymentDate || null,
        autoPayEnabled: values.autoPayEnabled,
        paymentMethod: values.paymentMethod,
        status: values.status,
      };
      await onSave(payload);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="subscription-modal" role="dialog" aria-modal="true" aria-labelledby="subscription-form-title">
        <div className="modal-heading">
          <div><p className="eyebrow">SUBSCRIPTION DETAILS</p><h2 id="subscription-form-title">{editing ? 'Edit subscription' : 'Add a subscription'}</h2></div>
          <button className="icon-button" type="button" aria-label="Close form" onClick={onClose}>×</button>
        </div>
        <form className="subscription-form" onSubmit={submit}>
          <label>Subscription name<input autoFocus name="name" value={values.name} onChange={update} placeholder="e.g. Spotify Premium" required maxLength={120} /></label>
          <div className="form-two-columns">
            <label>Category<select name="category" value={values.category} onChange={update} required><option value="" disabled>Choose a category</option>{!CATEGORIES.includes(values.category) && values.category && <option value={values.category}>{values.category}</option>}{CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
            <label>Amount<input name="amount" type="number" min="0.01" step="0.01" value={values.amount} onChange={update} placeholder="0.00" required /></label>
          </div>
          <div className="form-three-columns">
            <label>Currency<input name="currency" value={values.currency} onChange={update} maxLength={3} minLength={3} required /></label>
            <label>Billing cycle<select name="billingCycle" value={values.billingCycle} onChange={update}>{CYCLES.map((cycle) => <option key={cycle} value={cycle}>{readable(cycle)}</option>)}</select></label>
            <label>Status<select name="status" value={values.status} onChange={update}>{STATUSES.map((status) => <option key={status} value={status}>{readable(status)}</option>)}</select></label>
          </div>
          <div className="form-two-columns">
            <label>Start date<input name="startDate" type="date" value={values.startDate} onChange={update} required /></label>
            <label>Next payment date<input name="nextPaymentDate" type="date" value={values.nextPaymentDate || ''} onChange={update} required={values.status === 'active'} /></label>
          </div>
          <div className="form-two-columns">
            <label>Payment method<select name="paymentMethod" value={values.paymentMethod} onChange={update}><option value="">Not specified</option><option value="UPI">UPI</option><option value="Card">Card</option><option value="Other">Other</option></select></label>
            <label className="checkbox-label"><input name="autoPayEnabled" type="checkbox" checked={values.autoPayEnabled} onChange={update} /> Auto-pay is enabled</label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions"><button className="secondary-button" type="button" onClick={onClose}>Cancel</button><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add subscription'}</button></div>
        </form>
      </section>
    </div>
  );
}

function SubscriptionDetail({ onEdit, onDelete }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [subscription, setSubscription] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingAction, setSavingAction] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderDate, setReminderDate] = useState('');
  const [allowAfterPaymentDate, setAllowAfterPaymentDate] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    subscriptionsApi.get(id).then((item) => {
      if (active) {
        setSubscription(item);
        setReminderEnabled(Boolean(item.cancellationReminder));
        setReminderDate(item.reminderDate?.slice(0, 10) || '');
      }
    }).catch((requestError) => {
      if (active) setError(getApiError(requestError));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [id]);

  async function saveReminder(event) {
    event.preventDefault();
    setSavingAction(true);
    setActionMessage('');
    try {
      const updated = await subscriptionsApi.setReminder(id, { enabled: reminderEnabled, reminderDate, allowAfterPaymentDate });
      setSubscription(updated);
      setActionMessage(reminderEnabled ? 'Cancellation reminder saved.' : 'Cancellation reminder removed.');
    } catch (requestError) {
      setActionMessage(getApiError(requestError));
    } finally {
      setSavingAction(false);
    }
  }

  async function changeCancellationStatus(status) {
    setSavingAction(true);
    setActionMessage('');
    try {
      const result = await subscriptionsApi.cancel(id, status);
      setSubscription(result.subscription);
      setReminderEnabled(Boolean(result.subscription.cancellationReminder));
      setReminderDate(result.subscription.reminderDate?.slice(0, 10) || '');
      setActionMessage(result.message);
    } catch (requestError) {
      setActionMessage(getApiError(requestError));
    } finally {
      setSavingAction(false);
    }
  }

  if (loading) return <div className="empty-state">Loading subscription…</div>;
  if (error) return <div className="empty-state"><p className="form-error" role="alert">{error}</p><Link className="secondary-button" to="/">Back to subscriptions</Link></div>;
  if (!subscription) return null;

  const rows = [
    ['Category', subscription.category], ['Amount', formatMoney(subscription.amount, subscription.currency)],
    ['Billing cycle', readable(subscription.billingCycle)], ['Status', readable(subscription.status)],
    ['Start date', formatDate(subscription.startDate)], ['Next payment', formatDate(subscription.nextPaymentDate)],
    ['Last paid', subscription.lastPaidAt ? `${formatDate(subscription.lastPaidAt)} · ${formatMoney(subscription.lastPaidAmount ?? subscription.amount, subscription.currency)}` : 'Not recorded'],
    ['Auto-pay', subscription.autoPayEnabled ? 'Enabled' : 'Disabled'], ['Payment method', subscription.paymentMethod || 'Not specified'],
  ];
  return (
    <section className="detail-card">
      <Link to="/" className="back-link">← All subscriptions</Link>
      <div className="detail-heading"><div><span className={`category-icon ${subscription.category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{subscription.name.slice(0, 1).toUpperCase()}</span></div><div className="detail-title"><p className="eyebrow">SUBSCRIPTION DETAILS</p><h1>{subscription.name}</h1><span className={`status-pill status-${subscription.status}`}>{readable(subscription.status)}</span></div></div>
      <div className="detail-grid">{rows.map(([label, value]) => <div className="detail-row" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
      <section className="renewal-controls">
        <h2>Cancellation reminder</h2>
        <p>Get an in-app reminder to review this subscription. Any cancellation must be completed with the provider.</p>
        <form className="reminder-form" onSubmit={saveReminder}>
          <label className="checkbox-label"><input type="checkbox" checked={reminderEnabled} onChange={(event) => setReminderEnabled(event.target.checked)} /> Remind me to review cancellation</label>
          <label>Reminder date<input type="date" value={reminderDate} onChange={(event) => setReminderDate(event.target.value)} required={reminderEnabled} disabled={!reminderEnabled} /></label>
          <label className="checkbox-label reminder-override"><input type="checkbox" checked={allowAfterPaymentDate} onChange={(event) => setAllowAfterPaymentDate(event.target.checked)} disabled={!reminderEnabled} /> Allow reminder after next payment</label>
          <button className="secondary-button" type="submit" disabled={savingAction}>{savingAction ? 'Saving…' : 'Save reminder'}</button>
        </form>
        {actionMessage && <p className="action-message" role="status">{actionMessage}</p>}
      </section>
      {subscription.status !== 'cancelled' && <section className="cancellation-controls"><h2>Cancellation status</h2><p>SubTrack only records your status; it does not cancel the subscription with the provider.</p><div className="detail-actions"><button className="secondary-button" type="button" disabled={savingAction} onClick={() => changeCancellationStatus('cancellation_scheduled')}>Mark cancellation scheduled</button><button className="danger-button" type="button" disabled={savingAction} onClick={() => changeCancellationStatus('cancelled')}>I cancelled with provider</button></div></section>}
      <div className="detail-actions"><button className="secondary-button" type="button" onClick={() => onEdit(subscription)}>Edit subscription</button>{subscription.status !== 'cancelled' && <button className="danger-button" type="button" onClick={() => onDelete(subscription)}>Delete record</button>}</div>
    </section>
  );
}

export default function SubscriptionDashboard() {
  const navigate = useNavigate();
  const [subscriptions, setSubscriptions] = useState([]);
  const [filters, setFilters] = useState({ search: '', category: '', billingCycle: '', status: '' });
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [renewalData, setRenewalData] = useState({ upcoming: [], overdue: [] });
  const [busySubscriptionId, setBusySubscriptionId] = useState('');

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
      const [items, renewals] = await Promise.all([subscriptionsApi.list(query), subscriptionsApi.upcoming()]);
      setSubscriptions(items);
      setRenewalData(renewals);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timeout = setTimeout(loadSubscriptions, filters.search ? 250 : 0);
    return () => clearTimeout(timeout);
  }, [loadSubscriptions, filters.search]);

  const categories = useMemo(() => [...new Set(subscriptions.map((item) => item.category))].sort(), [subscriptions]);
  const totalMonthly = useMemo(() => subscriptions.filter((item) => !['cancelled', 'expired'].includes(item.status)).reduce((sum, item) => {
    if (item.currency !== 'INR') return sum;
    const amount = Number(item.amount);
    return sum + amount / ({ monthly: 1, quarterly: 3, yearly: 12 }[item.billingCycle] || 1);
  }, 0), [subscriptions]);

  async function changeListStatus(subscription, action) {
    const subscriptionId = subscription._id || subscription.id;
    if (action === 'cancel' && !window.confirm(`Schedule cancellation for ${subscription.name}? SubTrack will not cancel it with the provider.`)) return;
    setBusySubscriptionId(subscriptionId);
    setNotice('');
    setError('');
    try {
      if (action === 'cancel') {
        const result = await subscriptionsApi.cancel(subscriptionId, 'cancellation_scheduled');
        setSubscriptions((current) => current.map((item) => (item._id || item.id) === subscriptionId ? result.subscription : item));
        setNotice(result.message);
      } else {
        const result = await subscriptionsApi.markPaid(subscriptionId);
        setSubscriptions((current) => current.map((item) => (item._id || item.id) === subscriptionId ? result.subscription : item));
        setNotice(result.message);
      }
      setRenewalData(await subscriptionsApi.upcoming());
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setBusySubscriptionId('');
    }
  }

  async function saveSubscription(payload) {
    const subscriptionId = modal?.id || modal?._id;
    if (subscriptionId) await subscriptionsApi.update(subscriptionId, payload);
    else await subscriptionsApi.create(payload);
    setModal(null);
    setNotice(modal?.id ? 'Subscription updated.' : 'Subscription added.');
    await loadSubscriptions();
    navigate('/');
  }

  async function editFromDetails(subscription) {
    setModal(subscription);
  }

  async function deleteSubscription(subscription) {
    if (!window.confirm(`Delete ${subscription.name}? This cannot be undone.`)) return;
    try {
      await subscriptionsApi.remove(subscription._id || subscription.id);
      setNotice('Subscription deleted.');
      setSubscriptions((current) => current.filter((item) => (item._id || item.id) !== (subscription._id || subscription.id)));
      setModal(null);
      navigate('/');
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }

  return (
    <div className="dashboard-shell">
      <AppNavigation />
      <main className="dashboard-main">
        <Routes>
          <Route path="/subscriptions/:id" element={<SubscriptionDetail onEdit={editFromDetails} onDelete={deleteSubscription} />} />
          <Route path="*" element={(
            <>
              <div className="dashboard-title-row"><div><p className="eyebrow">YOUR RECURRING LIFE, AT A GLANCE</p><h1>Subscriptions</h1><p className="dashboard-subtitle">Keep the things you love, minus the surprises.</p></div><button className="primary-button add-button" type="button" onClick={() => setModal({})}><span>＋</span> Add subscription</button></div>
              <section className="overview-strip"><div><span className="overview-icon">↻</span><span><small>ACTIVE SUBSCRIPTIONS</small><strong>{subscriptions.filter((item) => item.status === 'active').length}</strong></span></div><div><span className="overview-icon purple-icon">₹</span><span><small>MONTHLY EQUIVALENT</small><strong>{formatMoney(totalMonthly, 'INR')}<small className="per-month"> / month</small></strong></span></div><div><span className="overview-icon green-icon">⌁</span><span><small>NEXT RENEWAL</small><strong>{formatDate(subscriptions.filter((item) => item.status === 'active' && item.nextPaymentDate).sort((a, b) => new Date(a.nextPaymentDate) - new Date(b.nextPaymentDate))[0]?.nextPaymentDate)}</strong></span></div></section>
              <section className="renewal-board">
                <div className="renewal-column"><h2>Due in the next 7 days <span>{renewalData.upcoming.length}</span></h2>{renewalData.upcoming.length ? renewalData.upcoming.map((item) => <Link className="renewal-item" to={`/subscriptions/${item._id}`} key={item._id}><span>{item.name}</span><strong>{formatDate(item.calculatedNextPaymentDate)}</strong></Link>) : <p className="renewal-empty">No upcoming renewals.</p>}</div>
                <div className="renewal-column overdue-column"><h2>Overdue <span>{renewalData.overdue.length}</span></h2>{renewalData.overdue.length ? renewalData.overdue.map((item) => <Link className="renewal-item" to={`/subscriptions/${item._id}`} key={item._id}><span>{item.name}</span><strong>{formatDate(item.calculatedNextPaymentDate)}</strong></Link>) : <p className="renewal-empty">Nothing overdue.</p>}</div>
              </section>
              <section className="subscriptions-section">
                <div className="section-heading"><div><h2>Your subscriptions <span>{subscriptions.length}</span></h2><p>Manage and keep track of your recurring payments.</p></div><button className="refresh-button" type="button" onClick={loadSubscriptions} aria-label="Refresh subscriptions">↻</button></div>
                <div className="filter-bar"><label className="search-field"><span aria-hidden="true">⌕</span><input aria-label="Search subscriptions" placeholder="Search subscriptions…" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} /></label><select aria-label="Filter by category" value={filters.category} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}><option value="">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select><select aria-label="Filter by billing cycle" value={filters.billingCycle} onChange={(event) => setFilters((current) => ({ ...current, billingCycle: event.target.value }))}><option value="">All cycles</option>{CYCLES.map((cycle) => <option key={cycle} value={cycle}>{readable(cycle)}</option>)}</select><select aria-label="Filter by status" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}><option value="">All statuses</option>{STATUSES.map((status) => <option key={status} value={status}>{readable(status)}</option>)}</select></div>
                {notice && <p className="success-notice" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">×</button></p>}
                {error && <p className="form-error" role="alert">{error}</p>}
                {loading ? <div className="empty-state">Loading your subscriptions…</div> : subscriptions.length === 0 ? <div className="empty-state"><span className="empty-icon">◷</span><h3>{Object.values(filters).some(Boolean) ? 'No matching subscriptions' : 'Your list is ready when you are'}</h3><p>{Object.values(filters).some(Boolean) ? 'Try adjusting your search or filters.' : 'Add your first subscription to keep upcoming payments in view.'}</p>{!Object.values(filters).some(Boolean) && <button className="primary-button" type="button" onClick={() => setModal({})}>Add a subscription</button>}</div> : (
                  <div className="subscription-list">{subscriptions.map((subscription) => {
                    const subscriptionId = subscription._id || subscription.id;
                    return <article className="subscription-row" key={subscriptionId}>
                      <span className={`category-icon ${subscription.category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>{subscription.name.slice(0, 1).toUpperCase()}</span>
                      <div className="subscription-name"><Link to={`/subscriptions/${subscriptionId}`}>{subscription.name}</Link><span>{subscription.category} <i>·</i> {readable(subscription.billingCycle)}</span></div>
                      <div className="subscription-amount"><strong>{formatMoney(subscription.amount, subscription.currency)}</strong><span>per {subscription.billingCycle === 'yearly' ? 'year' : subscription.billingCycle === 'quarterly' ? 'quarter' : 'month'}</span></div>
                      <div className="subscription-next"><span>Next payment</span><strong>{formatDate(subscription.nextPaymentDate)}</strong></div>
                      <span className={`status-pill status-${subscription.status}`}>{readable(subscription.status)}</span>
                      {!['cancelled', 'expired'].includes(subscription.status) && <div className="subscription-row-actions"><button className="paid-button" type="button" title="Record a payment in SubTrack only; no charge will be made." disabled={busySubscriptionId === subscriptionId} onClick={() => changeListStatus(subscription, 'paid')}>{busySubscriptionId === subscriptionId ? 'Saving…' : 'Paid'}</button>{subscription.status === 'active' && <button className="cancel-button" type="button" disabled={busySubscriptionId === subscriptionId} onClick={() => changeListStatus(subscription, 'cancel')}>Cancel</button>}</div>}
                      <button className="row-menu" type="button" aria-label={`Edit ${subscription.name}`} onClick={() => setModal(subscription)}>···</button>
                    </article>;
                  })}</div>
                )}
              </section>
            </>
          )} />
        </Routes>
      </main>
      {modal && <SubscriptionForm initial={modal._id ? modal : null} onClose={() => setModal(null)} onSave={saveSubscription} />}
      <footer className="dashboard-footer"><span>© 2026 SubTrack</span><span>Built for a little more clarity <b>✳</b></span></footer>
    </div>
  );
}
