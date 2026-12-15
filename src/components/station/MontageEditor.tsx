import { useEffect, useRef, useState } from 'preact/hooks';
import {
  INPUTS,
  REFERENCES,
  TRACE_COLORS,
  colourBySide,
  shortName,
  toCustom,
  validChannel,
  type CustomChannel,
  type CustomMontage,
  type Montage,
  type TraceColor,
} from '../../engine/montage';
import { MAX_CUSTOM, exportText, mergeMontages, newMontageId, parseMontageFile } from './custom-montages';
import { electrodeName, type LabelStyle } from './regions';

interface Props {
  /** The user's montages, as stored. */
  customs: CustomMontage[];
  /** Every montage (built in and custom), to start a new one from. */
  all: Montage[];
  /** The montage on screen. */
  current: string;
  /** Open on this custom montage, or start a new one from the montage on screen. */
  start: string | null;
  labels: LabelStyle;
  /** Store the list; show `use` if given. */
  onSave: (list: CustomMontage[], use?: string) => void;
  onClose: () => void;
}

const problem = (c: CustomChannel) =>
  c.a === c.b ? 'Input 1 and input 2 are the same electrode' : c.b === 'lap' && !validChannel(c.a, c.b) ? 'The Laplacian needs a scalp electrode at input 1' : !validChannel(c.a, c.b) ? 'This pair cannot be derived' : null;

/** A new custom montage copied from `m`. */
const copyOf = (m: Montage) =>
  toCustom(m, newMontageId(), m.custom ? `${m.label} (copy)` : `My ${m.label.charAt(0).toLowerCase()}${m.label.slice(1)}`, `${m.short.slice(0, 4)}*`);

/**
 * Make, edit, import and export custom montages: chains of channels, each an electrode minus an
 * electrode or a computed reference, each with a line colour.
 */
export default function MontageEditor({ customs, all, current, start, labels, onSave, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [list, setList] = useState<CustomMontage[]>(customs);
  const fromScreen = () => {
    const base = all.find((m) => m.id === current) ?? all[0];
    return copyOf(base);
  };
  const [draft, setDraft] = useState<CustomMontage>(() => customs.find((m) => m.id === start) ?? fromScreen());
  // Changed since it was opened or saved (an untouched new copy is not).
  const [dirty, setDirty] = useState(false);
  const [base, setBase] = useState(current);
  const [msg, setMsg] = useState<string | null>(null);
  const isNew = !list.some((m) => m.id === draft.id);

  useEffect(() => {
    ref.current?.querySelector<HTMLInputElement>('#mx-name')?.focus();
  }, []);

  const edit = (next: CustomMontage) => (setDraft(next), setDirty(true), setMsg(null));
  const setGroups = (groups: CustomChannel[][]) => edit({ ...draft, groups });
  const setChannel = (gi: number, ci: number, patch: Partial<CustomChannel>) =>
    setGroups(draft.groups.map((g, i) => (i !== gi ? g : g.map((c, j) => (j !== ci ? c : { ...c, ...patch })))));

  /** Move a channel up or down; past the end of its chain it moves into the next one. */
  const move = (gi: number, ci: number, dir: -1 | 1) => {
    const groups = draft.groups.map((g) => [...g]);
    const [ch] = groups[gi].splice(ci, 1);
    const to = ci + dir;
    if (to >= 0 && to <= groups[gi].length) groups[gi].splice(to, 0, ch);
    else if (dir < 0 && gi > 0) groups[gi - 1].push(ch);
    else if (dir > 0 && gi < groups.length - 1) groups[gi + 1].unshift(ch);
    else groups[gi].splice(ci, 0, ch);
    setGroups(groups.filter((g) => g.length));
  };
  const remove = (gi: number, ci: number) => setGroups(draft.groups.map((g, i) => (i !== gi ? g : g.filter((_, j) => j !== ci))).filter((g) => g.length));
  const addChannel = (gi: number) => {
    const g = draft.groups[gi];
    const last = g[g.length - 1];
    // Carry on the chain: the next channel starts where the last one ended.
    const a = last && INPUTS.includes(last.b) ? last.b : last?.a ?? 'Fp1';
    const b = INPUTS.find((e) => e !== a && !g.some((c) => c.a === a && c.b === e)) ?? 'Cz';
    setGroups(draft.groups.map((x, i) => (i !== gi ? x : [...x, { a, b, ...(last?.color ? { color: last.color } : {}) }])));
  };
  const addChain = () => setGroups([...draft.groups, [{ a: 'Fz', b: 'Cz' }]]);
  const splitAt = (gi: number, ci: number) => {
    const g = draft.groups[gi];
    setGroups([...draft.groups.slice(0, gi), g.slice(0, ci), g.slice(ci), ...draft.groups.slice(gi + 1)]);
  };

  const problems = draft.groups.flat().map(problem).filter(Boolean);
  const count = draft.groups.flat().length;
  const canSave = count > 0 && problems.length === 0 && draft.label.trim().length > 0 && (!isNew || list.length < MAX_CUSTOM);

  const confirmDiscard = () => !dirty || confirm('Discard the changes to this montage?');
  const open = (m: CustomMontage) => {
    if (m.id === draft.id || !confirmDiscard()) return;
    setDraft(m);
    setDirty(false);
    setMsg(null);
  };
  const startNew = () => {
    if (!confirmDiscard()) return;
    const b = all.find((m) => m.id === base) ?? all[0];
    setDraft(copyOf(b));
    setDirty(false);
    setMsg(null);
  };
  const save = (use: boolean) => {
    const clean: CustomMontage = { ...draft, label: draft.label.trim(), short: (draft.short.trim() || shortName(draft.label)).slice(0, 5) };
    const next = isNew ? [...list, clean] : list.map((m) => (m.id === clean.id ? clean : m));
    setList(next);
    setDraft(clean);
    setDirty(false);
    onSave(next, use ? clean.id : undefined);
    setMsg(use ? null : `Saved “${clean.label}”.`);
    if (use) onClose();
  };
  const del = () => {
    if (isNew) return startNew();
    if (!confirm(`Delete the montage “${draft.label}”? This cannot be undone.`)) return;
    const next = list.filter((m) => m.id !== draft.id);
    setList(next);
    onSave(next);
    setDraft(fromScreen());
    setDirty(false);
    setMsg('Montage deleted.');
  };
  const close = () => confirmDiscard() && onClose();

  const download = () => {
    const blob = new Blob([exportText(list)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `electrodex-montages-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const importFile = async (file: File) => {
    try {
      const incoming = parseMontageFile(await file.text());
      const next = mergeMontages(list, incoming);
      setList(next);
      onSave(next);
      setMsg(`Imported ${incoming.length} montage${incoming.length === 1 ? '' : 's'}.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  };

  const name = (e: string) => electrodeName(e, labels);
  const colorSelect = (value: TraceColor | undefined, onChange: (c: TraceColor | undefined) => void, label: string) => (
    <span class="mx__color">
      <span class="mx__swatch" aria-hidden="true">
        <span class="mx__swatch-line" style={{ background: value ? `var(--tc-${value})` : 'var(--trace)' }} />
      </span>
      <select aria-label={label} value={value ?? ''} onChange={(e) => onChange(((e.target as HTMLSelectElement).value || undefined) as TraceColor | undefined)}>
        <option value="">Default</option>
        {TRACE_COLORS.map((c) => (
          <option value={c.id}>{c.name}</option>
        ))}
      </select>
    </span>
  );

  let row = 0;
  return (
    <div class="dialog-backdrop" onClick={close}>
      <div
        class="dialog dialog--wide win mx"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mx-title"
        ref={ref}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), close())}
      >
        <div class="win__title">
          <h2 id="mx-title">Custom montages</h2>
        </div>
        <div class="win__body mx__body">
          <aside class="mx__side">
            <h3 class="mx__h">Your montages</h3>
            {list.length === 0 ? (
              <p class="mx__empty">None yet. The one on the right is a copy of the montage on screen: change it and save it.</p>
            ) : (
              <ul class="mx__list">
                {list.map((m) => (
                  <li>
                    <button type="button" class={`mx__item${m.id === draft.id ? ' is-sel' : ''}`} aria-current={m.id === draft.id} onClick={() => open(m)}>
                      <span class="mx__short mono">{m.short}</span> {m.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <label class="mx__field">
              <span>Start a new one from</span>
              <select value={base} onChange={(e) => setBase((e.target as HTMLSelectElement).value)}>
                {all.map((m) => (
                  <option value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>
            <button type="button" class="btn" onClick={startNew} disabled={list.length >= MAX_CUSTOM}>
              New montage
            </button>
            <h3 class="mx__h">Share</h3>
            <div class="mx__row">
              <button type="button" class="btn" onClick={download} disabled={list.length === 0}>
                Export (.json)
              </button>
              <button type="button" class="btn" onClick={() => fileRef.current?.click()}>
                Import…
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  const f = (e.target as HTMLInputElement).files?.[0];
                  if (f) importFile(f);
                  (e.target as HTMLInputElement).value = '';
                }}
              />
            </div>
            <p class="mx__note">Montages are kept in this browser. Export them to use them in another browser or to give them to someone.</p>
          </aside>

          <section class="mx__main" aria-label="Edit montage">
            <div class="mx__names">
              <label class="mx__field mx__field--grow">
                <span>Name</span>
                <input id="mx-name" type="text" maxLength={80} value={draft.label} onInput={(e) => edit({ ...draft, label: (e.target as HTMLInputElement).value })} />
              </label>
              <label class="mx__field">
                <span>Toolbar name</span>
                <input
                  type="text"
                  maxLength={5}
                  size={6}
                  value={draft.short}
                  placeholder={shortName(draft.label)}
                  onInput={(e) => edit({ ...draft, short: (e.target as HTMLInputElement).value })}
                />
              </label>
            </div>
            <div class="mx__row">
              <label class="mx__check">
                <input type="checkbox" checked={draft.aux} onChange={() => edit({ ...draft, aux: !draft.aux })} /> Show EKG (and Photic) below
              </label>
              <span class="mx__spacer" />
              <button type="button" class="btn" onClick={() => edit(colourBySide(draft))} title="Left electrodes blue, right red, midline black">
                Colour by side
              </button>
              <button type="button" class="btn" onClick={() => setGroups(draft.groups.map((g) => g.map(({ a, b }) => ({ a, b }))))}>
                Clear colours
              </button>
            </div>

            <div class="mx__chains">
              {draft.groups.map((g, gi) => (
                <fieldset class="mx__chain">
                  <legend>
                    Chain {gi + 1} <span class="mx__count">({g.length} channel{g.length === 1 ? '' : 's'})</span>
                  </legend>
                  <table class="mx__table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">Input 1</th>
                        <th scope="col" aria-hidden="true" />
                        <th scope="col">Input 2</th>
                        <th scope="col">Line colour</th>
                        <th scope="col">
                          <span class="visually-hidden">Order</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.map((c, ci) => {
                        const n = ++row;
                        const p = problem(c);
                        const what = `channel ${n}`;
                        return (
                          <tr class={p ? 'is-bad' : ''}>
                            <td class="mono">{n}</td>
                            <td>
                              <select aria-label={`Input 1 of ${what}`} value={c.a} onChange={(e) => setChannel(gi, ci, { a: (e.target as HTMLSelectElement).value })}>
                                {INPUTS.map((e) => (
                                  <option value={e}>{name(e)}</option>
                                ))}
                              </select>
                            </td>
                            <td aria-hidden="true">−</td>
                            <td>
                              <select aria-label={`Input 2 of ${what}`} value={c.b} onChange={(e) => setChannel(gi, ci, { b: (e.target as HTMLSelectElement).value })}>
                                <optgroup label="Electrode">
                                  {INPUTS.map((e) => (
                                    <option value={e}>{name(e)}</option>
                                  ))}
                                </optgroup>
                                <optgroup label="Reference">
                                  {REFERENCES.map((r) => (
                                    <option value={r.id}>{r.name}</option>
                                  ))}
                                </optgroup>
                              </select>
                              {p && <span class="mx__bad">{p}</span>}
                            </td>
                            <td>{colorSelect(c.color, (color) => setChannel(gi, ci, { color }), `Line colour of ${what}`)}</td>
                            <td class="mx__order">
                              <button type="button" class="btn mx__icon" aria-label={`Move ${what} up`} title="Move up" disabled={gi === 0 && ci === 0} onClick={() => move(gi, ci, -1)}>
                                ▲
                              </button>
                              <button
                                type="button"
                                class="btn mx__icon"
                                aria-label={`Move ${what} down`}
                                title="Move down"
                                disabled={gi === draft.groups.length - 1 && ci === g.length - 1}
                                onClick={() => move(gi, ci, 1)}
                              >
                                ▼
                              </button>
                              {ci > 0 && (
                                <button type="button" class="btn mx__icon" aria-label={`Start a new chain at ${what}`} title="Start a new chain here" onClick={() => splitAt(gi, ci)}>
                                  ⤒
                                </button>
                              )}
                              <button type="button" class="btn mx__icon" aria-label={`Remove ${what}`} title="Remove" onClick={() => remove(gi, ci)}>
                                ✕
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div class="mx__row">
                    <button type="button" class="btn" onClick={() => addChannel(gi)}>
                      + Channel
                    </button>
                    {colorSelect(
                      g.every((c) => c.color === g[0].color) ? g[0].color : undefined,
                      (color) => setGroups(draft.groups.map((x, i) => (i !== gi ? x : x.map((c) => ({ ...c, color }))))),
                      `Line colour of every channel in chain ${gi + 1}`,
                    )}
                    <span class="mx__hint">colour of the whole chain</span>
                  </div>
                </fieldset>
              ))}
              <button type="button" class="btn" onClick={addChain}>
                + Chain
              </button>
            </div>
          </section>
        </div>
        <div class="mx__foot">
          <p class="mx__status" role="status">
            {msg ??
              (problems.length
                ? `${problems.length} channel${problems.length === 1 ? '' : 's'} cannot be derived.`
                : `${count} channel${count === 1 ? '' : 's'} in ${draft.groups.length} chain${draft.groups.length === 1 ? '' : 's'}${dirty || isNew ? ' · not saved' : ''}.`)}
          </p>
          <button type="button" class="btn" onClick={del}>
            {isNew ? 'Discard' : 'Delete'}
          </button>
          <button type="button" class="btn" onClick={() => save(false)} disabled={!canSave}>
            Save
          </button>
          <button type="button" class="btn btn--default" onClick={() => save(true)} disabled={!canSave}>
            Save and show
          </button>
          <button type="button" class="btn" onClick={close}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
