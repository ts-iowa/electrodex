/**
 * Build-time loader for the review EEGs: the report form (src/content/report.yaml) and the cases
 * (src/content/cases/*.yaml), typed. Used by the tutorial pages, the station page (which hands the
 * data to the station as props, so the browser never parses YAML) and the tests.
 */
import { parse } from 'yaml';
import reportRaw from '../content/report.yaml?raw';
import type { ReportTemplate, ReviewCase, TourAt } from './review';

const files = import.meta.glob('../content/cases/*.yaml', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

interface RawReport extends ReportTemplate {
  references: string[];
}

const rawReport = parse(reportRaw) as RawReport;

export const REPORT: ReportTemplate = { sections: rawReport.sections, find: rawReport.find };
export const REPORT_REFERENCES: string[] = rawReport.references ?? [];

const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : v === undefined || v === null ? [] : [String(v)]);

export const CASES: ReviewCase[] = Object.values(files)
  .map((raw) => {
    const d = parse(raw) as Record<string, any>;
    return {
      id: String(d.id),
      title: String(d.title),
      history: String(d.history ?? '').trim(),
      scenario: String(d.recording?.scenario),
      seed: Number(d.recording?.seed),
      answers: Object.fromEntries(Object.entries(d.answers ?? {}).map(([k, v]) => [k, list(v)])),
      notes: Object.fromEntries(Object.entries(d.notes ?? {}).map(([k, v]) => [k, String(v).trim()])),
      find: Object.fromEntries(Object.entries(d.find ?? {}).map(([k, v]) => [k, Number(v)])),
      summary: String(d.summary ?? '').trim(),
      technicalNote: String(d.technical_note ?? '').trim(),
      prior: String(d.prior ?? '').trim(),
      tour: (Array.isArray(d.tour) ? d.tour : []).map((x: any) => ({
        at: {
          ...(x.at?.t !== undefined ? { t: Number(x.at.t) } : {}),
          ...(x.at?.pattern ? { pattern: String(x.at.pattern), n: Number(x.at.n ?? 1) } : {}),
          ...(x.at?.state ? { state: String(x.at.state) as TourAt['state'] } : {}),
        },
        title: String(x.title ?? '').trim(),
        text: String(x.text ?? '').trim(),
      })),
      pitfalls: list(d.pitfalls).map((p) => p.trim()),
      reviewed: d.reviewed === true,
    };
  })
  .sort((a, b) => a.id.localeCompare(b.id));

export function caseFor(dexId: string): ReviewCase | undefined {
  return CASES.find((c) => c.id === dexId);
}
