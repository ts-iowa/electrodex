import { useEffect, useRef, useState } from 'preact/hooks';
import {
  ARRANGEMENTS,
  INPUTS,
  REFERENCES,
  TRACE_COLORS,
  buildReferential,
  colourBySide,
  customChannel,
  describeCustom,
  isRef,
  mirrorChain,
  shortName,
  sideColour,
  toCustom,
  validChannel,
  type Arrangement,
  type BuildColour,
  type CustomChannel,
  type CustomMontage,
  type Montage,
  type TraceColor,
} from '../../engine/montage';
import { SCALP, electrode } from '../../engine/electrodes';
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
  c.a === c.b
    ? 'Input 1 and input 2 are the same electrode'
    : (c.b === 'lap' || c.b === 'ipsi' || c.b === 'contra') && !validChannel(c.a, c.b)
      ? `${c.b === 'lap' ? 'The Laplacian' : 'An ear reference that follows the side'} needs a scalp electrode at input 1`
      : !validChannel(c.a, c.b)
        ? 'This pair cannot be derived'
        : null;

/** A new custom montage copied from `m`. */
const copyOf = (m: Montage) =>
  toCustom(m, newMontageId(), m.custom ? `${m.label} (copy)` : `My ${m.label.charAt(0).toLowerCase()}${m.label.slice(1)}`, `${m.short.slice(0, 4)}*`);

/** The electrodes laid out roughly as on the head, nose up: one row per line of the 10-20 grid. */
const HEAD_ROWS: Array<Array<string | null>> = [
  [null, null, 'Fp1', null, 'Fp2', null, null],
  [null, 'F7', 'F3', 'Fz', 'F4', 'F8', null],
  ['A1', 'T7', 'C3', 'Cz', 'C4', 'T8', 'A2'],
  [null, 'P7', 'P3', 'Pz', 'P4', 'P8', null],
  [null, null, 'O1', null, 'O2', null, null],
];

const REF_WORDS: Record<string, string> = { ipsi: 'the ipsilateral ear', contra: 'the contralateral ear', ears: 'linked ears', avg: 'the average', lap: 'the Laplacian' };
const NAME_WORDS: Record<string, string> = { ipsi: 'ipsilateral ear', contra: 'contralateral ear', ears: 'linked ears', avg: 'average', lap: 'Laplacian' };
const refShort = (b: string) => REFERENCES.find((r) => r.id === b)?.short ?? b;

/**
 * Make, edit, import and export custom montages: chains of channels, each an electrode minus an
 * electrode or a computed reference, each with a line colour. A builder makes a whole referential
 * montage in one go, and any montage or chain can be re-referred to another reference.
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
  // Earlier versions of the draft, for Undo.
  const [past, setPast] = useState<CustomMontage[]>([]);
  // Changed since it was opened or saved (an untouched new copy is not).
  const [dirty, setDirty] = useState(false);
  const [base, setBase] = useState(current);
  const [msg, setMsg] = useState<string | null>(null);
  // The referential builder.
  const [buildOpen, setBuildOpen] = useState(false);
  const [bRef, setBRef] = useState('ipsi');
  const [bSel, setBSel] = useState<string[]>(SCALP);
  const [bArr, setBArr] = useState<Arrangement>('left-right-mid');
  const [bCol, setBCol] = useState<BuildColour>('side');
  const isNew = !list.some((m) => m.id === draft.id);

  useEffect(() => {
    ref.current?.querySelector<HTMLInputElement>('#mx-name')?.focus();
  }, []);

  const name = (e: string) => electrodeName(e, labels);
  const refWords = (b: string) => REF_WORDS[b] ?? name(b);

  const edit = (next: CustomMontage, note: string | null = null) => {
    setPast((p) => [...p.slice(-99), draft]);
    setDraft(next);
    setDirty(true);
    setMsg(note);
  };
  const undo = () => {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast(past.slice(0, -1));
    setDraft(prev);
    setDirty(true);
    setMsg('Undone.');
  };
  const replaceDraft = (m: CustomMontage, note: string | null = null) => {
    setDraft(m);
    setPast([]);
    setDirty(false);
    setMsg(note);
  };
  const setGroups = (groups: CustomChannel[][], note: string | null = null) => edit({ ...draft, groups }, note);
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
    let next: CustomChannel;
    if (last && (isRef(last.b) || (g.length > 1 && g.every((c) => c.b === last.b)))) {
      // A referential chain: the next electrode not yet in it, to the same reference.
      const a = INPUTS.find((e) => !g.some((c) => c.a === e) && validChannel(e, last.b)) ?? last.a;
      next = { a, b: last.b };
    } else {
      // A bipolar chain: the next channel starts where the last one ended.
      const a = last && INPUTS.includes(last.b) ? last.b : (last?.a ?? 'Fp1');
      const b = INPUTS.find((e) => e !== a && !g.some((c) => c.a === a && c.b === e)) ?? 'Cz';
      next = { a, b };
    }
    if (last?.color) next.color = last.color;
    setGroups(draft.groups.map((x, i) => (i !== gi ? x : [...x, next])));
  };
  const addChain = () => setGroups([...draft.groups, [{ a: 'Fz', b: 'Cz' }]]);
  const splitAt = (gi: number, ci: number) => {
    const g = draft.groups[gi];
    setGroups([...draft.groups.slice(0, gi), g.slice(0, ci), g.slice(ci), ...draft.groups.slice(gi + 1)]);
  };
  const moveChain = (gi: number, dir: -1 | 1) => {
    const groups = [...draft.groups];
    const [g] = groups.splice(gi, 1);
    groups.splice(gi + dir, 0, g);
    setGroups(groups);
  };
  const insertChain = (gi: number, g: CustomChannel[], note: string) => setGroups([...draft.groups.slice(0, gi + 1), g, ...draft.groups.slice(gi + 1)], note);
  const removeChain = (gi: number) => setGroups(draft.groups.filter((_, i) => i !== gi), `Chain ${gi + 1} removed. Undo brings it back.`);

  /** Re-refer channels to `b` where they can take it; say which cannot. */
  const reRefer = (b: string, gi: number | null) => {
    if (!b) return;
    const skipped: string[] = [];
    const groups = draft.groups.map((g, i) =>
      gi !== null && i !== gi
        ? g
        : g.map((c) => {
            if (validChannel(c.a, b)) return { ...c, b };
            skipped.push(name(c.a));
            return c;
          }),
    );
    const where = gi === null ? 'Every channel' : `Chain ${gi + 1}`;
    // A new montage that still has a builder name follows the reference it was moved to.
    const named = gi === null && !skipped.length && isNew && /^Referential: /.test(draft.label) ? { label: refName(b), short: `R-${refShort(b)}`.slice(0, 5) } : {};
    edit({ ...draft, ...named, groups }, skipped.length ? `${where} now refers to ${refWords(b)}, except ${skipped.join(', ')}, which cannot.` : `${where} now refers to ${refWords(b)}.`);
  };

  const refName = (b: string) => `Referential: ${NAME_WORDS[b] ?? name(b)}`;
  const runBuild = (mode: 'replace' | 'add') => {
    const { groups, skipped } = buildReferential(bSel, bRef, bArr, bCol);
    if (!groups.length) return setMsg('Choose at least one electrode that can use this reference.');
    const left = skipped.length ? ` ${skipped.map(name).join(', ')} left out: ${skipped.length === 1 ? 'it' : 'they'} cannot be referred to ${refWords(bRef)}.` : '';
    const n = groups.flat().length;
    // A new montage that still has a builder name takes the new reference's name.
    const named = isNew && /^Referential: /.test(draft.label) && mode === 'replace' ? { label: refName(bRef), short: `R-${refShort(bRef)}`.slice(0, 5) } : {};
    edit(
      { ...draft, ...named, groups: mode === 'replace' ? groups : [...draft.groups, ...groups] },
      `${mode === 'replace' ? 'Built' : 'Added'} ${n} channel${n === 1 ? '' : 's'} referred to ${refWords(bRef)}.${left}`,
    );
  };

  const problems = draft.groups.flat().map(problem).filter(Boolean);
  const count = draft.groups.flat().length;
  const canSave = count > 0 && problems.length === 0 && draft.label.trim().length > 0 && (!isNew || list.length < MAX_CUSTOM);
  const commonRef = (chs: CustomChannel[]) => (chs.length && chs.every((c) => c.b === chs[0].b) ? chs[0].b : '');

  const confirmDiscard = () => !dirty || confirm('Discard the changes to this montage?');
  const open = (m: CustomMontage) => {
    if (m.id === draft.id || !confirmDiscard()) return;
    replaceDraft(m);
  };
  const startNew = () => {
    if (!confirmDiscard()) return;
    const b = all.find((m) => m.id === base) ?? all[0];
    replaceDraft(copyOf(b));
  };
  const startReferential = () => {
    if (!confirmDiscard()) return;
    const { groups } = buildReferential(bSel, bRef, bArr, bCol);
    replaceDraft(
      { id: newMontageId(), label: refName(bRef), short: `R-${refShort(bRef)}`.slice(0, 5), aux: true, groups },
      'A new referential montage. Choose the reference and the electrodes below, then Rebuild.',
    );
    setBuildOpen(true);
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
    replaceDraft(fromScreen(), 'Montage deleted.');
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
  const refGroup = (
    <optgroup label="Reference">
      {REFERENCES.map((r) => (
        <option value={r.id} title={r.name}>
          {r.menu}
        </option>
      ))}
    </optgroup>
  );
  /** A reference for many channels: a computed reference, an ear or a scalp electrode. */
  const refSelect = (value: string, onChange: (b: string) => void, label: string, placeholder: string) => (
    <select aria-label={label} value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value)}>
      {!value && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {refGroup}
      <optgroup label="Ear electrode">
        <option value="A1">{name('A1')}</option>
        <option value="A2">{name('A2')}</option>
      </optgroup>
      <optgroup label="Scalp electrode">
        {SCALP.map((e) => (
          <option value={e}>{name(e)}</option>
        ))}
      </optgroup>
    </select>
  );

  const toggle = (e: string) => setBSel(bSel.includes(e) ? bSel.filter((x) => x !== e) : [...bSel, e]);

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
            <h3 class="mx__h">New montage</h3>
            <button type="button" class="btn" onClick={startReferential} disabled={list.length >= MAX_CUSTOM}>
              New referential montage
            </button>
            <label class="mx__field">
              <span>Or start from a copy of</span>
              <select value={base} onChange={(e) => setBase((e.target as HTMLSelectElement).value)}>
                {all.map((m) => (
                  <option value={m.id}>{m.label}</option>
                ))}
              </select>
            </label>
            <button type="button" class="btn" onClick={startNew} disabled={list.length >= MAX_CUSTOM}>
              New copy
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
              <span class="mx__kind" data-testid="mx-kind">
                {describeCustom(draft)}
              </span>
            </div>
            <div class="mx__tools" role="group" aria-label="Whole montage">
              <label class="mx__field">
                <span>Reference of every channel</span>
                {refSelect(commonRef(draft.groups.flat()), (b) => reRefer(b, null), 'Reference of every channel', 'Mixed…')}
              </label>
              <button type="button" class="btn" onClick={() => edit(colourBySide(draft))} title="Left electrodes blue, right red, midline black">
                Colour by side
              </button>
              <button type="button" class="btn" onClick={() => setGroups(draft.groups.map((g) => g.map(({ a, b }) => ({ a, b }))))}>
                Clear colours
              </button>
              <button type="button" class="btn" onClick={undo} disabled={past.length === 0}>
                Undo
              </button>
            </div>

            <details class="mx__build" open={buildOpen} onToggle={(e) => setBuildOpen((e.target as HTMLDetailsElement).open)}>
              <summary>Build a referential montage</summary>
              <div class="mx__build-body">
                <div class="mx__build-opts">
                  <label class="mx__field">
                    <span>Reference</span>
                    {refSelect(bRef, setBRef, 'Builder reference', '')}
                  </label>
                  <label class="mx__field">
                    <span>Order</span>
                    <select aria-label="Builder order" value={bArr} onChange={(e) => setBArr((e.target as HTMLSelectElement).value as Arrangement)}>
                      {ARRANGEMENTS.map((a) => (
                        <option value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </label>
                  <label class="mx__field">
                    <span>Line colours</span>
                    <select aria-label="Builder line colours" value={bCol} onChange={(e) => setBCol((e.target as HTMLSelectElement).value as BuildColour)}>
                      <option value="side">By side (left blue, right red, midline black)</option>
                      <option value="none">Default</option>
                      {TRACE_COLORS.map((c) => (
                        <option value={c.id}>All {c.name.toLowerCase()}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div class="mx__pick-wrap">
                  <span class="mx__pick-title">
                    Electrodes <span class="mx__count">({bSel.length} chosen · nose up)</span>
                  </span>
                  <div class="mx__pick" role="group" aria-label="Electrodes to include">
                    {HEAD_ROWS.flat().map((e) => {
                      if (!e) return <span aria-hidden="true" />;
                      const on = bSel.includes(e);
                      const bad = on && !validChannel(e, bRef);
                      return (
                        <button
                          type="button"
                          class={`mx__el mx__el--${sideColour(e)}${on ? ' is-on' : ''}${bad ? ' is-bad' : ''}${electrode(e).region === 'ear' ? ' is-ear' : ''}`}
                          aria-pressed={on}
                          title={bad ? `${name(e)} cannot be referred to ${refWords(bRef)} and will be left out` : undefined}
                          onClick={() => toggle(e)}
                        >
                          {name(e)}
                        </button>
                      );
                    })}
                  </div>
                  <div class="mx__row">
                    <button type="button" class="btn mx__small" onClick={() => setBSel(SCALP)}>
                      All scalp
                    </button>
                    <button type="button" class="btn mx__small" onClick={() => setBSel([])}>
                      None
                    </button>
                  </div>
                </div>
                <div class="mx__row">
                  <button type="button" class="btn btn--default" onClick={() => runBuild('replace')}>
                    {count ? 'Rebuild (replaces the channels)' : 'Build'}
                  </button>
                  {count > 0 && (
                    <button type="button" class="btn" onClick={() => runBuild('add')}>
                      Add as new chains
                    </button>
                  )}
                </div>
              </div>
            </details>

            <div class="mx__chains">
              {draft.groups.map((g, gi) => (
                <fieldset class="mx__chain">
                  <legend>
                    Chain {gi + 1} <span class="mx__count">({g.length} channel{g.length === 1 ? '' : 's'})</span>
                  </legend>
                  <div class="mx__chain-tools">
                    <button type="button" class="btn mx__icon" aria-label={`Move chain ${gi + 1} up`} title="Move chain up" disabled={gi === 0} onClick={() => moveChain(gi, -1)}>
                      ▲
                    </button>
                    <button
                      type="button"
                      class="btn mx__icon"
                      aria-label={`Move chain ${gi + 1} down`}
                      title="Move chain down"
                      disabled={gi === draft.groups.length - 1}
                      onClick={() => moveChain(gi, 1)}
                    >
                      ▼
                    </button>
                    <button
                      type="button"
                      class="btn mx__small"
                      aria-label={`Mirror copy of chain ${gi + 1}`}
                      title="Add the same chain on the other side below this one (Fp1 ↔ Fp2, blue ↔ red)"
                      onClick={() => insertChain(gi, mirrorChain(g), `Added the mirror image of chain ${gi + 1} below it.`)}
                    >
                      Mirror copy
                    </button>
                    <button type="button" class="btn mx__small" aria-label={`Duplicate chain ${gi + 1}`} onClick={() => insertChain(gi, g.map((c) => ({ ...c })), `Duplicated chain ${gi + 1}.`)}>
                      Duplicate
                    </button>
                    <button type="button" class="btn mx__small" aria-label={`Remove chain ${gi + 1}`} onClick={() => removeChain(gi)}>
                      Remove chain
                    </button>
                  </div>
                  <table class="mx__table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">Input 1</th>
                        <th scope="col" aria-hidden="true" />
                        <th scope="col">Input 2</th>
                        <th scope="col">Shows as</th>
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
                                {refGroup}
                              </select>
                              {p && <span class="mx__bad">{p}</span>}
                            </td>
                            <td class="mono mx__shows">{p ? '—' : customChannel(c).label.split('-').map((x) => (x === 'Avg' || x === 'Lap' || x === 'A1A2' ? x : name(x))).join('-')}</td>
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
                    <span class="mx__spacer" />
                    <span class="mx__hint">Whole chain:</span>
                    {refSelect(commonRef(g), (b) => reRefer(b, gi), `Reference of every channel in chain ${gi + 1}`, 'Reference…')}
                    {colorSelect(
                      g.every((c) => c.color === g[0].color) ? g[0].color : undefined,
                      (color) => setGroups(draft.groups.map((x, i) => (i !== gi ? x : x.map((c) => ({ ...c, color }))))),
                      `Line colour of every channel in chain ${gi + 1}`,
                    )}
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
