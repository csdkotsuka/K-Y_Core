export interface ChangelogItem {
  sha: string;
  date: string; // YYYY-MM-DD
  summary: string;
}

export interface ChangelogResponse {
  source: 'github' | 'build' | 'none';
  items: ChangelogItem[];
}

export async function fetchChangelog(): Promise<ChangelogResponse> {
  const endpoints = ['/api/changelog', '/changelog.json'];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (!res.ok) continue;
      const data = (await res.json()) as Partial<ChangelogResponse>;
      if (Array.isArray(data.items) && data.items.length > 0) {
        return {
          source: data.source === 'github' ? 'github' : 'build',
          items: data.items,
        };
      }
    } catch {
      // try next fallback
    }
  }

  return { source: 'none', items: [] };
}
