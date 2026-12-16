import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import { getApiError, subscriptionsApi } from './subscriptionsApi.js';
import AppNavigation from './AppNavigation.jsx';

export default function SettingsPage({ page }) {
  const { user, logout } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(page === 'notifications');
  const [error, setError] = useState('');

  useEffect(() => {
    if (page !== 'notifications') return undefined;
    let mounted = true;
    subscriptionsApi.notifications().then((result) => {
      if (!mounted) return;
      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
    }).catch((requestError) => {
      if (mounted) setError(getApiError(requestError));
    }).finally(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, [page]);

  async function markRead(notification) {
    if (notification.isRead) return;
    try {
      const updated = await subscriptionsApi.markNotificationRead(notification._id);
      setNotifications((current) => current.map((item) => item._id === updated._id ? updated : item));
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch (requestError) {
      setError(getApiError(requestError));
    }
  }

  return (
    <div className="dashboard-shell">
      <AppNavigation />
      <main className="dashboard-main settings-main">
        {page === 'settings' ? <section className="settings-card"><p className="eyebrow">YOUR ACCOUNT</p><h1>Settings</h1><p className="settings-intro">Manage your SubTrack account and session.</p><div className="settings-profile"><span className="user-avatar">{user.name.slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><span>{user.email}</span></div></div><div className="settings-row"><span>Account name</span><strong>{user.name}</strong></div><div className="settings-row"><span>Email address</span><strong>{user.email}</strong></div><div className="settings-row"><span>Authentication</span><strong>Signed in securely</strong></div><button className="danger-button settings-logout" type="button" onClick={logout}>Sign out</button></section> : <section className="notifications-page-card"><div className="notifications-page-heading"><div><p className="eyebrow">STAY ONE STEP AHEAD</p><h1>Notifications</h1><p>{unreadCount} unread notification{unreadCount === 1 ? '' : 's'}</p></div><Link className="secondary-button" to="/dashboard">Back to dashboard</Link></div>{error && <p className="form-error" role="alert">{error}</p>}{loading ? <div className="empty-state">Loading notifications…</div> : notifications.length === 0 ? <div className="empty-state"><span className="empty-icon">✓</span><h3>You’re all caught up</h3><p>Upcoming renewals and cancellation reminders will appear here.</p></div> : <div className="full-notification-list">{notifications.map((item) => {const subscriptionId = item.subscriptionId?._id || item.subscriptionId;const content = <><span className={`notification-dot ${item.isRead ? 'read' : ''}`} /><span className="notification-copy"><strong>{item.type.replaceAll('_', ' ')}</strong><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString()}</small></span><span className={`notification-read-label ${item.isRead ? '' : 'unread'}`}>{item.isRead ? 'Read' : 'Unread'}</span></>;return subscriptionId ? <Link className="notification-item" key={item._id} to={`/subscriptions/${subscriptionId}`} onClick={() => markRead(item)}>{content}</Link> : <button className="notification-item" key={item._id} type="button" onClick={() => markRead(item)}>{content}</button>;})}</div>}</section>}
      </main>
      <footer className="dashboard-footer"><span>© 2026 SubTrack</span><span>Built for a little more clarity <b>✳</b></span></footer>
    </div>
  );
}
