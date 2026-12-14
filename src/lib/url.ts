/** Prefix a site path with the deploy base (`/electrodex/` on GitHub Pages). */
export function url(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const p = path.replace(/^\//, '');
  return `${base}/${p}`;
}

export const REPO_URL = 'https://github.com/ts-iowa/electrodex';

/** Prefilled "report a problem" issue link for a page or question. */
export function reportUrl(kind: 'atlas' | 'question', id: string, title: string): string {
  const params = new URLSearchParams({
    template: 'report-problem.yml',
    title: `[${kind}] ${id}: `,
    'item-id': id,
    'item-title': title,
  });
  return `${REPO_URL}/issues/new?${params.toString()}`;
}

/** Whether unreviewed drafts are shown (dev server, or PUBLIC_SHOW_DRAFTS=true at build). */
export const SHOW_DRAFTS = import.meta.env.DEV || import.meta.env.PUBLIC_SHOW_DRAFTS === 'true';
