import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getApiError, subscriptionsApi } from './subscriptionsApi.js';

export default function NotificationCenter() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    subscriptionsApi.notifications().then((result) => {
      if (!mounted) return;
      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
    }).catch((requestError) => {
      if (mounted) setError(getApiError(requestError));
    });
    return () => { mounted = false; };
  }, []);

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
    <div className="notification-center">
      <button className="notification-trigger" type="button" aria-label={`Notifications, ${unreadCount} unread`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span aria-hidden="true">♧</span>{unreadCount > 0 && <b>{unreadCount > 99 ? '99+' : unreadCount}</b>}
      </button>
      {open && <section className="notification-popover" aria-label="Notifications">
        <div className="notification-popover-heading"><div><strong>Notifications</strong><span>{unreadCount} unread</span></div><button type="button" onClick={() => setOpen(false)} aria-label="Close notifications">×</button></div>
        {error && <p className="notification-error" role="alert">{error}</p>}
        {notifications.length === 0 ? <p className="notification-empty">You’re all caught up. Renewal reminders will appear here.</p> : <div className="notification-list">
          {notifications.map((item) => {
            const subscriptionId = item.subscriptionId?._id || item.subscriptionId;
            const content = <><span className={`notification-dot ${item.isRead ? 'read' : ''}`} /><span className="notification-copy"><strong>{item.type.replaceAll('_', ' ')}</strong><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString()}</small></span></>;
            return subscriptionId ? <Link className={`notification-item ${item.isRead ? 'is-read' : ''}`} key={item._id} to={`/subscriptions/${subscriptionId}`} onClick={() => { markRead(item); setOpen(false); }}>{content}</Link> : <button className={`notification-item ${item.isRead ? 'is-read' : ''}`} key={item._id} type="button" onClick={() => markRead(item)}>{content}</button>;
          })}
        </div>}
      </section>}
    </div>
  );
}
