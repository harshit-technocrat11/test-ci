import { useEffect, useState, type FormEvent } from 'react';
import { api } from './api.ts';

type ManagedEvent = {
  id: number; title: string; venue: string; starts_at: string;
  capacity: number; status: 'draft' | 'published'; booked: number;
};

export function VendorDashboard({ vendorName }: { vendorName: string }) {
  const [events, setEvents] = useState<ManagedEvent[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    api<ManagedEvent[]>('vendor/events').then(items => {
      if (active) setEvents(items);
    }).catch((reason: Error) => {
      if (active) setError(reason.message);
    });
    return () => { active = false; };
  }, []);

  async function save(action: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      await action();
      setFeedback(message);
      setEvents(await api<ManagedEvent[]>('vendor/events'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update event.');
    } finally {
      setBusy(false);
    }
  }

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    void save(async () => {
      await api('vendor/events', 'POST', {
        ...data, capacity: Number(data.capacity), price_cents: Math.round(Number(data.price) * 100),
      });
      form.reset();
    }, 'Event draft saved.');
  }

  return <section className="listing vendor-dashboard" aria-labelledby="vendor-heading">
    <div className="section-heading"><div><h1 id="vendor-heading">Vendor dashboard</h1><p>{vendorName}</p></div></div>
    {error && <p className="notice error" role="alert">{error}</p>}
    {feedback && <p className="notice" role="status">{feedback}</p>}
    <div className="vendor-grid">
      <section aria-labelledby="managed-heading">
        <h2 id="managed-heading">Your events</h2>
        {!events && !error && <p role="status">Loading your events…</p>}
        {events?.length === 0 && <p className="empty">Create your first event to get started.</p>}
        <div className="ticket-list">
          {events?.map(event => <article className="ticket" key={event.id}>
            <div><h3>{event.title}</h3><p>{event.venue}</p>
              <p>{event.booked} booked · {event.capacity - event.booked} available</p></div>
            <div className="ticket-actions">
              <span className={'status ' + (event.status === 'published' ? 'confirmed' : 'cancelled')}>
                {event.status === 'published' ? 'Published' : 'Draft'}
              </span>
              {event.status === 'draft' && <button className="outline" disabled={busy}
                onClick={() => void save(() => api('vendor/events/' + event.id + '/publish', 'POST'), event.title + ' is live.')}>
                Publish
              </button>}
            </div>
          </article>)}
        </div>
      </section>
      <section className="vendor-create" aria-labelledby="create-event-heading">
        <h2 id="create-event-heading">Create event</h2>
        <form className="form" onSubmit={create}>
          <label>Event name<input name="title" required maxLength={100} /></label>
          <label>Category<select name="category">{['Music', 'Workshops', 'Food & Drink', 'Wellness'].map(category =>
            <option key={category}>{category}</option>)}</select></label>
          <label>Venue<input name="venue" required maxLength={120} /></label>
          <label>Start time (IST)<input name="starts_at" type="datetime-local" required /></label>
          <label>Description<textarea name="description" required maxLength={600} rows={3} /></label>
          <div className="vendor-fields">
            <label>Capacity<input name="capacity" type="number" min={1} max={1000} required /></label>
            <label>Price (₹)<input name="price" type="number" min={0} max={100000} step=".01" defaultValue={0} required /></label>
          </div>
          <button className="primary" disabled={busy}>Save draft</button>
        </form>
      </section>
    </div>
  </section>;
}
