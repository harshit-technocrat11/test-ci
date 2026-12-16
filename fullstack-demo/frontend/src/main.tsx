import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api.ts';
import type { Account, Booking, Event } from './api.ts';
import './styles.css';
import { VendorDashboard } from './VendorDashboard.tsx';

const categories = ['All events', 'Music', 'Workshops', 'Food & Drink', 'Wellness'];
const covers: Record<string, string> = {
  Music: '/images/afterdark.jpg', Workshops: '/images/clay.jpg',
  'Food & Drink': '/images/long-table.jpg', Wellness: '/images/wellness.jpg',
};
const dateLabel = (date: string) => new Intl.DateTimeFormat('en-IN', {
  weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
}).format(new Date(date + '+05:30'));
const priceLabel = (cents: number) => cents
  ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(cents / 100)
  : 'Free';
const salesEnded = (event: Event) => Date.parse(event.starts_at + '+05:30') <= Date.now();

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={event => {
    event.preventDefault();
    onClose();
  }}>
    <div className="dialog-heading"><h2 id="dialog-title">{title}</h2>
      <button type="button" className="ghost" aria-label="Close dialog" onClick={onClose}>✕</button></div>
    {children}
  </dialog>;
}

function App() {
  const [events, setEvents] = useState<Event[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [account, setAccount] = useState<Account | null>(null);
  const [view, setView] = useState<'discover' | 'tickets' | 'vendor'>('discover');
  const [category, setCategory] = useState(categories[0]);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number>();
  const [quantity, setQuantity] = useState(1);
  const [authMode, setAuthMode] = useState<'login' | 'register'>();
  const [cancelId, setCancelId] = useState<number>();
  const [hideFeedback, setHideFeedback] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const listing = useRef<HTMLElement>(null);
  const featured = events[0];
  const selected = events.find(event => event.id === selectedId);
  const visible = events.filter(event => (category === categories[0] || event.category === category)
    && [event.title, event.venue, event.category].some(value => value.toLowerCase().includes(query.trim().toLowerCase())));
  const refreshing = async () => setEvents(await api<Event[]>('events'));
  const loadTickets = async () => setBookings(await api<Booking[]>('bookings'));

  useEffect(() => {
    Promise.all([refreshing(), api<Account | null>('auth/me'), api<{ hideFeedback: boolean }>('config')])
      .then(([, user, config]) => { setAccount(user); setHideFeedback(config.hideFeedback); })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  }

  function discover() {
    setView('discover');
    setError('');
    setFeedback('');
    if (view === 'vendor') void refreshing().catch((reason: Error) => setError(reason.message));
  }

  function openEvent(id: number) {
    setQuantity(1);
    setError('');
    setFeedback('');
    setSelectedId(id);
  }

  function showTickets() {
    if (!account) {
      setError('');
      setAuthMode('login');
      return;
    }
    void run(async () => { await loadTickets(); setView('tickets'); });
  }

  function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    void run(async () => {
      setAccount(await api<Account>('auth/' + authMode, 'POST', data));
      setAuthMode(undefined);
    });
  }

  function book() {
    if (!account) {
      setError('');
      setAuthMode('login');
      return;
    }
    void run(async () => {
      await api('bookings', 'POST', { eventId: selectedId, quantity });
      setSelectedId(undefined);
      setView('tickets');
      await Promise.all([loadTickets(), refreshing()]);
      if (!hideFeedback) setFeedback('Booking confirmed. Your tickets are ready.');
    });
  }

  const dialogOpen = Boolean(authMode || selected || cancelId);
  return <>
    <header className="site-header"><div className="shell header-inner">
      <button className="brand" onClick={discover} disabled={busy}><span aria-hidden="true">✳</span>Event-booking-platfrom</button>
      <nav aria-label="Main navigation">
        <button className="ghost nav-link" aria-current={view === 'discover' ? 'page' : undefined} onClick={discover} disabled={busy}>Discover</button>
        <button className="ghost nav-link" aria-current={view === 'tickets' ? 'page' : undefined} onClick={showTickets} disabled={busy}>My tickets</button>
        {account?.role === 'vendor' && <button className="ghost nav-link" aria-current={view === 'vendor' ? 'page' : undefined}
          onClick={() => { setError(''); setFeedback(''); setView('vendor'); }}>Vendor dashboard</button>}
        {account ? <button className="outline" disabled={busy} onClick={() => void run(async () => {
          await api('auth/logout', 'POST'); setAccount(null); setBookings([]); setView('discover');
        })}>Sign out</button> : <button className="outline" disabled={busy || loading} onClick={() => {
          setError(''); setAuthMode('login');
        }}>Sign in</button>}
      </nav>
    </div></header>

    <main className="shell">
      {error && !dialogOpen && <p className="notice error" role="alert">{error}</p>}
      {feedback && <p className="notice" role="status">{feedback}</p>}
      {loading ? <p role="status" className="notice">Loading events…</p> : view === 'discover' ? <>
        {featured && <section className="hero" aria-label="Featured event"
          style={{ backgroundImage: 'linear-gradient(90deg, #1d0b2dec 3%, #230a32bb 45%, #230a3212 100%), url(' + covers[featured.category] + ')' }}>
          <div className="hero-content">
            <p className="eyebrow">LIVE EVENTS IN BENGALURU</p>
            <h1>Go out.<br />Find your people.</h1>
            <p>Live music, hands-on workshops, and unexpected plans close to home.</p>
            <button className="accent" onClick={() => listing.current?.scrollIntoView({ behavior: 'smooth' })}>Explore events <span aria-hidden="true">↘</span></button>
          </div>
          <button className="feature-link" aria-labelledby="featured-event-label"
            aria-describedby="featured-event-title" onClick={() => openEvent(featured.id)}>
            <span id="featured-event-label">FEATURED EVENT</span>
            <span id="featured-event-title" className="feature-title">{featured.title} <i aria-hidden="true">↗</i></span>
          </button>
        </section>}
        <section className="listing" ref={listing} aria-labelledby="events-heading">
          <div className="section-heading"><div><h2 id="events-heading">Upcoming events</h2><p>Bengaluru, India</p></div>
            <label className="search"><span aria-hidden="true">⌕</span><input aria-label="Search events" placeholder="Search events or venues" type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
          </div>
          <div className="filters" aria-label="Filter by category">
            {categories.map(item => <button key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}
          </div>
          <div className="event-grid">
            {visible.map(event => <article className="event-card" key={event.id}>
              <div className="cover">
                <img src={covers[event.category]} alt="" />
                <span className="tag">{event.category}</span>
              </div>
              <div className="event-detail">
                <time dateTime={event.starts_at + '+05:30'}>{dateLabel(event.starts_at)}</time>
                <h3><button className="event-title" onClick={() => openEvent(event.id)}>{event.title}</button></h3>
                <p>{event.venue}</p>
                <div className="event-footer"><strong>{priceLabel(event.price_cents)}</strong>
                  {salesEnded(event) ? <span>Sales ended</span> : event.available <= 4 && <span>{event.available ? event.available + ' tickets left' : 'Sold out'}</span>}
                </div>
              </div>
            </article>)}
          </div>
          {visible.length === 0 && <p className="empty">No events match your search.</p>}
        </section>
      </> : view === 'vendor' && account?.role === 'vendor' ? <VendorDashboard vendorName={account.name} /> : <section className="listing">
        <div className="section-heading"><div><h1>My tickets</h1><p>{account?.name}</p></div><button className="outline" onClick={discover} disabled={busy}>Browse events</button></div>
        {bookings.length === 0 && <p className="empty">You have no bookings yet.</p>}
        <div className="ticket-list">
          {bookings.map(ticket => <article className="ticket" key={ticket.id}>
            <div><p className="eyebrow">BOOKING #{ticket.id}</p><h2>{ticket.title}</h2>
              <p>{dateLabel(ticket.starts_at)} · {ticket.venue}</p><p>{ticket.quantity} {ticket.quantity === 1 ? 'ticket' : 'tickets'} · {priceLabel(ticket.price_cents * ticket.quantity)}</p></div>
            <div className="ticket-actions"><span className={'status ' + ticket.status}>{ticket.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}</span>
              {ticket.status === 'confirmed' && <button className="outline" disabled={busy} onClick={() => { setError(''); setCancelId(ticket.id); }}>Cancel booking</button>}</div>
          </article>)}
        </div>
      </section>}
    </main>

    {authMode ? <Modal key="authentication" title={authMode === 'login' ? 'Sign in' : 'Create an account'} onClose={() => {
      if (!busy) { setAuthMode(undefined); setError(''); }
    }}>
      {error && <p className="notice error" role="alert">{error}</p>}
      <form className="form" key={authMode} onSubmit={authenticate}>
        {authMode === 'register' && <label>Name<input name="name" required maxLength={80} autoComplete="name" /></label>}
        <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required maxLength={128} minLength={authMode === 'register' ? 10 : undefined} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} /></label>
        <button className="primary" disabled={busy}>{authMode === 'login' ? 'Sign in' : 'Create account'}</button>
        <button className="ghost" type="button" disabled={busy} onClick={() => {
          setError(''); setAuthMode(authMode === 'login' ? 'register' : 'login');
        }}>{authMode === 'login' ? 'Create an account' : 'Already have an account? Sign in'}</button>
      </form>
    </Modal> : selected ? <Modal key="event" title={selected.title} onClose={() => {
      if (!busy) { setSelectedId(undefined); setError(''); }
    }}>
      <img className="dialog-cover" src={covers[selected.category]} alt="" />
      <p className="dialog-meta">{dateLabel(selected.starts_at)} · {selected.venue}</p>
      <p>{selected.description}</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      {salesEnded(selected) || selected.available === 0 ? <p className="notice">{salesEnded(selected) ? 'Ticket sales have ended.' : 'This event is sold out.'}</p> :
        <div className="form"><label>Tickets<select value={quantity} onChange={event => setQuantity(Number(event.target.value))}>
          {[1, 2, 3, 4].map(count => <option key={count} disabled={count > selected.available} value={count}>{count}</option>)}
        </select></label>
        <p>{priceLabel(selected.price_cents * quantity)} total · {selected.available} available</p>
        <button className="primary" disabled={busy} onClick={book}>{account ? 'Book tickets' : 'Sign in to book'}</button></div>}
    </Modal> : cancelId && <Modal key="cancel" title="Cancel booking?" onClose={() => {
      if (!busy) { setCancelId(undefined); setError(''); }
    }}>
      <p>The tickets will be released back to the event.</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="form">
        <button className="primary" disabled={busy} onClick={() => void run(async () => {
          await api('bookings/' + cancelId, 'DELETE');
          setCancelId(undefined);
          await Promise.all([loadTickets(), refreshing()]);
          if (!hideFeedback) setFeedback('Booking cancelled.');
        })}>Confirm cancellation</button>
        <button className="outline" disabled={busy} onClick={() => { setCancelId(undefined); setError(''); }}>Keep booking</button>
      </div>
    </Modal>}
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
