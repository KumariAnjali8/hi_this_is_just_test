import { useEffect, useState } from 'react';
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { Link } from 'react-router-dom';
import { getApiError, subscriptionsApi } from './subscriptionsApi.js';
import AppNavigation from './AppNavigation.jsx';

const COLORS = ['#6c5ce7', '#38b58a', '#f29b55', '#ed6683', '#54a1d6', '#9d78d4', '#d2ad45', '#4bb7b5'];

function money(value, currency) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value); }
  catch { return `${currency} ${Number(value).toFixed(2)}`; }
}

function readableStatus(value) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function currencyTotals(items, field) {
  if (!items?.length) return money(0, 'INR');
  return items.map((item) => money(item[field], item.currency)).join(' · ');
}

function MetricCard({ label, value, detail, icon, tone = '' }) {
  return <article className="analytics-metric"><span className={`metric-icon ${tone}`}>{icon}</span><div><small>{label}</small><strong>{value}</strong>{detail && <span>{detail}</span>}</div></article>;
}

export default function AnalyticsDashboard() {
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([subscriptionsApi.summary(), subscriptionsApi.analytics()]).then(([summaryData, analyticsData]) => {
      if (!mounted) return;
      setSummary(summaryData);
      setAnalytics(analyticsData);
    }).catch((requestError) => {
      if (mounted) setError(getApiError(requestError));
    }).finally(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, []);

  if (loading) return <div className="analytics-state" role="status">Loading your dashboard…</div>;
  if (error) return <div className="analytics-state"><p className="form-error" role="alert">{error}</p><button className="secondary-button" type="button" onClick={() => window.location.reload()}>Try again</button></div>;
  if (!summary || !analytics) return null;

  const hasData = analytics.categorySpending.length > 0;
  const chartData = analytics.categorySpending.map((item) => ({ name: `${item.category} (${item.currency})`, value: item.monthlyEquivalent }));
  const renewalDate = (value) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(value));

  return (
    <div className="dashboard-shell"><AppNavigation /><main className="analytics-page">
      <div className="analytics-page-heading"><div><p className="eyebrow">A CLEARER VIEW OF YOUR RECURRING SPEND</p><h1>Your dashboard</h1><p>Account-wide estimates based on your active subscriptions.</p></div><Link className="primary-button" to="/subscriptions">Manage subscriptions <span aria-hidden="true">→</span></Link></div>
      <section className="metrics-grid" aria-label="Spending summary">
        <MetricCard label="ACTIVE SUBSCRIPTIONS" value={summary.activeSubscriptionCount} detail="Active plans" icon="↻" />
        <MetricCard label="MONTHLY ESTIMATE" value={currencyTotals(summary.spendingByCurrency, 'monthlyEquivalent')} detail="Grouped by currency" icon="₹" tone="metric-purple" />
        <MetricCard label="ANNUAL ESTIMATE" value={currencyTotals(summary.spendingByCurrency, 'annualEstimate')} detail="Monthly estimate × 12" icon="↗" tone="metric-green" />
        <MetricCard label="AUTO-PAY ENABLED" value={summary.autoPayEnabledCount} detail="Active subscriptions" icon="⌁" tone="metric-orange" />
      </section>
      <p className="estimate-disclaimer">Estimates normalize active subscription amounts by billing cycle and remain grouped by currency. Actual billing dates and partial periods may vary.</p>
      <section className="analytics-grid">
        <article className="analytics-card category-chart-card"><div className="analytics-card-heading"><div><h2>Spending by category</h2><p>Monthly equivalent · active subscriptions</p></div></div>{hasData ? <div className="chart-layout"><div className="donut-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={chartData} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={3}><Cell fill={COLORS[0]} />{chartData.slice(1).map((item, index) => <Cell key={item.name} fill={COLORS[(index + 1) % COLORS.length]} />)}</Pie><Tooltip formatter={(value, _name, entry) => [money(value, entry.payload.name.match(/\(([^)]+)\)$/)?.[1] || 'INR'), 'Monthly estimate']} /><Legend /></PieChart></ResponsiveContainer></div><div className="category-breakdown">{analytics.categorySpending.map((item, index) => <div className="category-breakdown-row" key={`${item.category}-${item.currency}`}><span className="chart-swatch" style={{ backgroundColor: COLORS[index % COLORS.length] }} /><span className="category-breakdown-name">{item.category}<small>{item.currency}</small></span><strong>{money(item.monthlyEquivalent, item.currency)}<small>{money(item.annualEstimate, item.currency)} / yr</small></strong></div>)}</div></div> : <div className="analytics-empty"><span>◷</span><strong>No spending to chart yet</strong><p>Add an active subscription to see category breakdowns.</p><Link to="/subscriptions">Add a subscription</Link></div>}</article>
        <article className="analytics-card"><div className="analytics-card-heading"><div><h2>Upcoming renewals</h2><p>Due within the next seven days</p></div><Link to="/subscriptions">View all</Link></div>{summary.upcomingRenewals.length ? <div className="analytics-list">{summary.upcomingRenewals.map((item) => <Link className="analytics-list-row" to={`/subscriptions/${item._id}`} key={item._id}><span className="analytics-avatar">{item.name.slice(0, 1).toUpperCase()}</span><span className="analytics-list-copy"><strong>{item.name}</strong><small>{item.category}</small></span><span className="analytics-list-end"><strong>{renewalDate(item.calculatedNextPaymentDate)}</strong><small>{money(item.amount, item.currency)}</small></span></Link>)}</div> : <div className="analytics-empty compact"><span>✓</span><strong>No renewals due this week</strong><p>You’re all caught up.</p></div>}</article>
      </section>
      <section className="analytics-grid analytics-lower-grid">
        <article className="analytics-card"><div className="analytics-card-heading"><div><h2>Recently added</h2><p>Your latest subscription entries</p></div></div>{summary.recentlyAdded.length ? <div className="analytics-list">{summary.recentlyAdded.map((item) => <Link className="analytics-list-row" to={`/subscriptions/${item._id}`} key={item._id}><span className="analytics-avatar">{item.name.slice(0, 1).toUpperCase()}</span><span className="analytics-list-copy"><strong>{item.name}</strong><small>{item.category} · {readableStatus(item.status)}</small></span><span className="analytics-list-end"><strong>{money(item.amount, item.currency)}</strong><small>{new Date(item.createdAt).toLocaleDateString()}</small></span></Link>)}</div> : <div className="analytics-empty compact"><strong>No subscriptions yet</strong><p>Add your first plan from My subscriptions.</p><Link to="/subscriptions">Add subscription</Link></div>}</article>
        <article className="analytics-card"><div className="analytics-card-heading"><div><h2>Subscription spending</h2><p>Monthly and annual estimates by plan</p></div></div>{analytics.subscriptionSpending.length ? <div className="spending-table">{analytics.subscriptionSpending.map((item) => <div className="spending-table-row" key={item.id}><span><strong>{item.name}</strong><small>{item.category} · {readableStatus(item.billingCycle)}</small></span><span><strong>{money(item.monthlyEquivalent, item.currency)} / mo</strong><small>{money(item.annualEstimate, item.currency)} / yr</small></span></div>)}</div> : <div className="analytics-empty compact"><strong>No active spending</strong><p>Cancelled and expired plans are excluded.</p></div>}</article>
      </section>
      <p className="analytics-footnote">{summary.estimateNote}</p>
    </main><footer className="dashboard-footer"><span>© 2026 SubTrack</span><span>Built for a little more clarity <b>✳</b></span></footer></div>
  );
}
