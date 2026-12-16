import { Link, NavLink } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import NotificationCenter from './NotificationCenter.jsx';

export default function AppNavigation() {
  const { user, logout } = useAuth();
  return (
    <header className="dashboard-header app-header">
      <Link className="brand" to="/dashboard"><span className="brand-icon">S</span> subtrack</Link>
      <nav className="dashboard-nav" aria-label="Main navigation">
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/subscriptions">My subscriptions</NavLink>
        <NavLink to="/notifications">Notifications</NavLink>
        <NavLink to="/settings">Settings</NavLink>
      </nav>
      <div className="dashboard-user"><NotificationCenter /><span className="user-avatar">{user.name.slice(0, 1).toUpperCase()}</span><span className="user-email">{user.email}</span><button type="button" className="logout-link" onClick={logout}>Sign out</button></div>
    </header>
  );
}
