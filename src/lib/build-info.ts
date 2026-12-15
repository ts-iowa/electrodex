/**
 * Build-time facts for review exports: the git commit the site was built from and when.
 * Imported only from page frontmatter (it runs in Node at build time).
 */
import { execSync } from 'node:child_process';
import type { CollectionEntry } from 'astro:content';
import type { ExportMeta } from './review-store';

let commit: string | undefined;
function gitCommit(): string {
  if (commit === undefined) {
    try {
      commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      commit = '';
    }
  }
  return commit;
}

const builtAt = new Date().toISOString();

/** What a review export needs to know about the site and its tutorials (minus the URL, added in the browser). */
export function reviewMeta(pages: Array<CollectionEntry<'atlas'>>): Omit<ExportMeta, 'url'> {
  return {
    build: gitCommit(),
    builtAt,
    tutorials: Object.fromEntries(
      pages.map((p) => [p.data.id, { title: p.data.title, file: `src/content/atlas/${p.id}.md`, draft: !p.data.reviewed }]),
    ),
  };
}
