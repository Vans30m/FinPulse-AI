import API_BASE_URL from "../config/api";

const API_BASE = `${API_BASE_URL}/api`;

function getHeaders() {
  const token = localStorage.getItem('finpulse_token') || localStorage.getItem('finpulse-token') || '';
  const storedUser = JSON.parse(localStorage.getItem('finpulse-user') || '{}');
  const userId = storedUser.id || '';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (userId) headers['X-User-Id'] = userId;
  return headers;
}

export const dashboardService = {
  // WATCHLISTS
  async getWatchlists(): Promise<any[]> {
    const token = localStorage.getItem('finpulse_token') || localStorage.getItem('finpulse-token');
    if (!token) return [];
    const res = await fetch(`${API_BASE}/watchlists`, {
      headers: getHeaders()
    });
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('finpulse:force-login'));
    }
    if (!res.ok) throw new Error('Failed to fetch watchlists');
    return res.json();
  },

  async createWatchlist(data: any): Promise<any> {
    const res = await fetch(`${API_BASE}/watchlists`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to create watchlist');
    }
    return res.json();
  },

  async deleteWatchlist(id: string): Promise<any> {
    const res = await fetch(`${API_BASE}/watchlists/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to delete watchlist');
    }
    return res.json();
  },

  async renameWatchlist(id: string, name: string): Promise<any> {
    const res = await fetch(`${API_BASE}/watchlists/${id}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify({ name })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to rename watchlist');
    }
    return res.json();
  },

  async addWatchlistItem(listId: string, item: any): Promise<any> {
    const res = await fetch(`${API_BASE}/watchlists/${listId}/items`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(item)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to add watchlist item');
    }
    return res.json();
  },

  async removeWatchlistItem(itemId: string): Promise<any> {
    const res = await fetch(`${API_BASE}/watchlists/items/${itemId}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Failed to remove watchlist item');
    return res.json();
  },

  async updateWatchlistItem(itemId: string, data: { notes?: string; pinned?: boolean; favorite?: boolean }): Promise<any> {
    const res = await fetch(`${API_BASE}/watchlists/items/${itemId}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('Failed to update watchlist item');
    return res.json();
  },

  // FIX: backend now returns { source: 'live' | 'fallback', rankings: [...] }
  // instead of a bare array (see watchlist.ts ai-rankings route). This type
  // was the actual root cause of the "Property does not exist on rankings/
  // source" errors in watchlist.tsx and useDashboard.ts — the old signature
  // here still promised a bare array, which conflicted with the new shape
  // no matter how the hook or component tried to type/cast around it.
  async getWatchlistAIRankings(id: string, refresh?: boolean): Promise<{
    source: 'live' | 'fallback';
    rankings: { symbol: string; score: number; reason: string }[];
  }> {
    const url = refresh
      ? `${API_BASE}/watchlists/${id}/ai-rankings?refresh=true`
      : `${API_BASE}/watchlists/${id}/ai-rankings`;
    const res = await fetch(url, {
      headers: getHeaders()
    });
    if (!res.ok) throw new Error('Failed to fetch AI rankings');
    return res.json();
  },
};