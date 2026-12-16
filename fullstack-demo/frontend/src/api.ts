export type Event = {
  id: number; title: string; venue: string; category: string; starts_at: string;
  description: string; price_cents: number; capacity: number; available: number;
};

export type Account = { id: number; name: string; email: string; role: 'customer' | 'vendor' };
export type Booking = {
  id: number; title: string; venue: string; starts_at: string; price_cents: number;
  quantity: number; status: 'confirmed' | 'cancelled';
};

export async function api<T>(path: string, method = 'GET', data?: object): Promise<T> {
  const response = await fetch('/api/' + path, {
    method,
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  if (response.status === 204) return undefined as T;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? 'Request failed.');
  return result;
}
