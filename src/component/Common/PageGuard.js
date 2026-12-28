import React from 'react';
import { useLocation } from 'react-router-dom';

/*
 * Without this, one faulty page blanked the entire website. Now only that page
 * is replaced by a message; the menu stays, and opening another page recovers.
 */
class Guard extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error) { console.error('[page]', error); }

  componentDidUpdate(prev) {
    if (this.state.failed && prev.page !== this.props.page) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" style={{ maxWidth: 440, margin: '18vh auto 0', padding: '2rem', textAlign: 'center', background: '#fff', borderRadius: 20, border: '1px solid #e6eaf0', color: '#1e293b' }}>
        <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.2rem' }}>This page could not open</h2>
        <p style={{ margin: '0 0 1.2rem', color: '#64748b', lineHeight: 1.55 }}>
          Something went wrong on our side. Anything you already saved is safe. Try again, or open another page.
        </p>
        <button type="button" onClick={() => window.location.reload()}
          style={{ border: 'none', borderRadius: 999, padding: '0.7rem 1.4rem', background: '#2f7d43', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
          Try again
        </button>
      </div>
    );
  }
}

export default function PageGuard({ children }) {
  const { pathname } = useLocation();
  return <Guard page={pathname}>{children}</Guard>;
}
