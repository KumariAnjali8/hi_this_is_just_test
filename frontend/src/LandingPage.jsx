import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

const SAMPLE_INITIAL = [
  { id: 'demo-stream', name: 'Streamly Plus', category: 'Entertainment', amount: 12.99, currency: 'USD', cycle: 'monthly', nextPayment: '2026-12-22', status: 'active', autopay: true },
  { id: 'demo-cloud', name: 'CloudSpace', category: 'Productivity', amount: 59.99, currency: 'USD', cycle: 'yearly', nextPayment: '2027-01-08', status: 'active', autopay: false },
  { id: 'demo-fitness', name: 'FitClub', category: 'Health', amount: 24.5, currency: 'USD', cycle: 'monthly', nextPayment: '2026-12-27', status: 'active', autopay: true },
];

function formatMoney(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function DemoWorkspace() {
  const [subscriptions, setSubscriptions] = useState(SAMPLE_INITIAL);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [notice, setNotice] = useState('');
  const monthlyTotal = useMemo(() => subscriptions.filter((item) => item.status === 'active').reduce((total, item) => total + item.amount / ({ monthly: 1, quarterly: 3, yearly: 12 }[item.cycle]), 0), [subscriptions]);

  function addDemoSubscription(event) {
    event.preventDefault();
    const name = newName.trim();
    const amount = Number(newAmount);
    if (!name || !Number.isFinite(amount) || amount <= 0) return;
    setSubscriptions((items) => [...items, {
      id: `demo-${Date.now()}`, name, category: 'New', amount, currency: 'USD', cycle: 'monthly', nextPayment: '2027-01-15', status: 'active', autopay: false,
    }]);
    setNotice(`${name} added to this demo.`);
    setNewName('');
    setNewAmount('');
    setShowAdd(false);
  }

  function toggleStatus(id) {
    setSubscriptions((items) => items.map((item) => item.id === id ? { ...item, status: item.status === 'active' ? 'cancelled' : 'active' } : item));
    setNotice('Demo status updated. No account data was changed.');
  }

  return (
    <div className="landing-demo" aria-label="Interactive sample subscription dashboard">
      <div className="demo-window-bar"><span /><span /><span /><small>YOUR SUBSCRIPTIONS</small><span className="demo-window-badge">LIVE DEMO</span></div>
      <div className="demo-content">
        <div className="demo-summary"><div><small>MONTHLY RECURRING</small><strong>{formatMoney(monthlyTotal)}</strong><span>Estimated from active plans</span></div><div className="demo-summary-count"><small>ACTIVE PLANS</small><strong>{subscriptions.filter((item) => item.status === 'active').length}</strong></div></div>
        <div className="demo-list-heading"><strong>Your subscriptions</strong><button type="button" onClick={() => { setShowAdd((value) => !value); setNotice(''); }}>{showAdd ? 'Close' : '+ Add sample'}</button></div>
        {showAdd && <form className="demo-add-form" onSubmit={addDemoSubscription}><label>Service name<input value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="e.g. MusicBox" required maxLength={60} /></label><label>Monthly amount<input type="number" value={newAmount} onChange={(event) => setNewAmount(event.target.value)} placeholder="9.99" min="0.01" step="0.01" required /></label><button className="demo-add-submit" type="submit">Add to demo</button></form>}
        <div className="demo-subscription-list">{subscriptions.map((item) => <div className={`demo-subscription ${item.status}`} key={item.id}><span className="demo-service-icon">{item.name.slice(0, 1).toUpperCase()}</span><span className="demo-service-name"><strong>{item.name}</strong><small>{item.category} · {item.status === 'active' ? `Next ${item.nextPayment}` : 'Cancelled in demo'}</small></span><strong className="demo-service-price">{formatMoney(item.amount)}<small>/{item.cycle === 'yearly' ? 'yr' : item.cycle === 'quarterly' ? 'qtr' : 'mo'}</small></strong><button className="demo-status-toggle" type="button" onClick={() => toggleStatus(item.id)}>{item.status === 'active' ? 'Cancel' : 'Restore'}</button></div>)}</div>
        {notice && <p className="demo-notice" role="status">{notice} <span>Sample only · not saved to an account</span></p>}
        <div className="demo-footer-note"><span>✦</span> Sample data · changes stay in this browser session</div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <Link className="brand" to="/" aria-label="SubTrack home"><span className="brand-icon">S</span> subtrack</Link>
        <nav className="landing-nav" aria-label="Landing page navigation"><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#demo">Preview</a></nav>
        <div className="landing-auth-links"><Link className="landing-signin" to="/login">Sign in</Link><Link className="landing-cta landing-cta-small" to="/register">Get started <span aria-hidden="true">→</span></Link></div>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy"><span className="landing-kicker"><i /> YOUR MONEY, IN RHYTHM</span><h1>Subscriptions,<br />under <em>control.</em></h1><p>All your recurring payments in one calm place. See what’s coming, understand what you spend, and make every subscription intentional.</p><div className="landing-hero-actions"><Link className="landing-cta" to="/register">Start tracking free <span aria-hidden="true">→</span></Link><a className="landing-watch-link" href="#demo"><span>▻</span> Explore the live demo</a></div><div className="landing-trust"><span className="trust-check">✓</span> Private by design <span className="trust-separator">·</span> No payment access required</div></div>
        <div className="landing-hero-visual"><div className="landing-glow" /><DemoWorkspace /><div className="landing-float-card"><span>↗</span><div><strong>Stay one step ahead</strong><small>Renewals, made visible</small></div></div></div>
      </section>

      <section className="landing-proof" aria-label="SubTrack benefits"><div><strong>One clear view</strong><span>Every recurring plan, together</span></div><div><strong>No more surprises</strong><span>See upcoming payments early</span></div><div><strong>Your data, yours</strong><span>Private and account-scoped</span></div></section>

      <section className="landing-section landing-features" id="features"><div className="landing-section-heading"><span className="landing-kicker">A LITTLE MORE CLARITY</span><h2>Small details. <em>Big peace of mind.</em></h2><p>Make recurring spending easier to see, understand, and manage.</p></div><div className="feature-grid"><article className="feature-card"><span className="feature-icon feature-violet">◷</span><h3>Know what’s next</h3><p>Upcoming renewals and overdue payments are easy to spot, so you have time to decide.</p></article><article className="feature-card"><span className="feature-icon feature-green">⌁</span><h3>See the whole picture</h3><p>Understand your monthly and annual estimates, with spending grouped by category.</p></article><article className="feature-card"><span className="feature-icon feature-orange">✳</span><h3>Stay intentional</h3><p>Set a cancellation review reminder and estimate what you might save. You stay in control.</p></article></div></section>

      <section className="landing-demo-section" id="demo"><div className="landing-section-heading"><span className="landing-kicker">TAKE A LOOK AROUND</span><h2>Try SubTrack, <em>risk-free.</em></h2><p>Add or cancel sample subscriptions below. Demo changes are temporary and never touch an account or database.</p></div><div className="landing-demo-wide"><DemoWorkspace /></div></section>


      <section className="landing-how" id="how-it-works"><div className="landing-section-heading"><span className="landing-kicker">GET STARTED IN MINUTES</span><h2>Simple from <em>the first step.</em></h2></div><div className="steps-grid"><article><span>01</span><h3>Create your space</h3><p>Sign up with your name, email, and password.</p></article><article><span>02</span><h3>Add what you use</h3><p>Keep the subscriptions you want to track in one list.</p></article><article><span>03</span><h3>Stay in the know</h3><p>See renewals, reminders, and spending at a glance.</p></article></div><Link className="landing-cta" to="/register">Make it easier today <span aria-hidden="true">→</span></Link></section>

      <section className="landing-bottom-cta"><div><span className="landing-kicker">A CLEARER VIEW STARTS HERE</span><h2>Ready to feel more in control?</h2><p>Start organizing your recurring life with SubTrack.</p></div><Link className="landing-cta landing-cta-light" to="/register">Create your free account <span aria-hidden="true">→</span></Link></section>

      <footer className="landing-footer"><Link className="brand" to="/" aria-label="SubTrack home"><span className="brand-icon">S</span> subtrack</Link><span>Subscriptions, under control.</span><div><Link to="/login">Sign in</Link><Link to="/register">Create account</Link></div><small>© 2026 SubTrack</small></footer>
    </main>
  );
}
