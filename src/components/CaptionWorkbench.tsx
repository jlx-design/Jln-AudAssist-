import { useState } from 'react';
import { Sparkles, RefreshCw, Check, Trash2, Plus, Loader2, Copy } from 'lucide-react';
import { CAPTION_STYLES, PLATFORMS, platformById } from '../lib/constants';
import { generateCaptions, fullText, type CaptionDraft, type GenerateRequest } from '../lib/campaignStore';
import { Chip, Empty, Notice, PlatformBadge } from './ui';

interface Props {
  captions: CaptionDraft[];
  onChange: (c: CaptionDraft[]) => void;
  request: Omit<GenerateRequest, 'styles' | 'platforms'>;
  platforms: string[];
  missingFacts?: string | null;
}

export default function CaptionWorkbench({ captions, onChange, request, platforms, missingFacts }: Props) {
  const [styles, setStyles] = useState<string[]>(['luxury', 'professional', 'short']);
  const [targets, setTargets] = useState<string[]>(platforms.length ? platforms : ['facebook', 'instagram']);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<number | null>(null);

  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const run = async (plats: string[], sty: string[], replaceIdx?: number) => {
    setError(null);
    setBusy(replaceIdx != null ? `re-${replaceIdx}` : 'all');
    try {
      const out = await generateCaptions({ ...request, platforms: plats, styles: sty, extraNotes: notes || undefined });
      const drafts: CaptionDraft[] = out.map((g) => ({
        platform: g.platform, style: g.style, content: g.caption, hashtags: g.hashtags ?? [], approved: false, source: 'ai',
      }));
      if (replaceIdx != null && drafts[0]) {
        onChange(captions.map((c, i) => (i === replaceIdx ? drafts[0] : c)));
      } else {
        onChange([...captions, ...drafts]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Caption generation failed');
    } finally { setBusy(null); }
  };

  const update = (i: number, patch: Partial<CaptionDraft>) => onChange(captions.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const approve = (i: number) => {
    const target = captions[i];
    // One approved caption per platform
    onChange(captions.map((c, j) => (j === i ? { ...c, approved: !c.approved } : c.platform === target.platform && !target.approved ? { ...c, approved: false } : c)));
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-gold-200 bg-gradient-to-br from-gold-50 to-white p-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <p className="label">Platforms</p>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => (
                <Chip key={p.id} on={targets.includes(p.id)} onClick={() => setTargets(toggle(targets, p.id))}>
                  <PlatformBadge id={p.id} /> {p.name}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="label">Caption styles</p>
            <div className="flex flex-wrap gap-2">
              {CAPTION_STYLES.map((s) => (
                <Chip key={s.id} on={styles.includes(s.id)} onClick={() => setStyles(toggle(styles, s.id))}>{s.name}</Chip>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4">
          <label className="label" htmlFor="notes">Anything to emphasise? (optional)</label>
          <input id="notes" className="input" placeholder="e.g. mention the weekend open house; keep a calm tone" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {missingFacts && <div className="mt-4"><Notice kind="warn">{missingFacts}</Notice></div>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="btn-gold" disabled={!!busy || !targets.length || !styles.length} onClick={() => run(targets, styles)}>
            {busy === 'all' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Generate Caption with AI
          </button>
          <button type="button" className="btn-ghost" onClick={() => onChange([...captions, { platform: targets[0] ?? 'facebook', style: 'professional', content: '', hashtags: [], approved: false, source: 'manual' }])}>
            <Plus className="h-4 w-4" /> Write my own
          </button>
          <span className="text-xs text-slate-500">The AI uses only the property details you entered. It never adds prices, features or claims you didn't supply.</span>
        </div>
        {error && <div className="mt-3"><Notice kind="error">{error}</Notice></div>}
      </div>

      {!captions.length ? (
        <Empty icon={<Sparkles className="h-8 w-8" />} title="No captions yet">
          Pick platforms and styles, then press Generate Caption with AI. You can edit, regenerate and approve each one.
        </Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {captions.map((c, i) => {
            const p = platformById(c.platform);
            const over = p && fullText(c).length > p.captionLimit;
            return (
              <div key={i} className={`rounded-xl border bg-white p-4 ${c.approved ? 'border-emerald-400 ring-1 ring-emerald-300' : 'border-slate-200'}`}>
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <select className="input w-auto py-1 text-xs" value={c.platform} onChange={(e) => update(i, { platform: e.target.value, approved: false })}>
                    {PLATFORMS.map((pl) => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
                  </select>
                  <select className="input w-auto py-1 text-xs" value={c.style} onChange={(e) => update(i, { style: e.target.value })}>
                    {CAPTION_STYLES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${c.source === 'ai' ? 'bg-navy-900 text-gold-200' : 'bg-slate-100 text-slate-600'}`}>
                    {c.source === 'ai' ? 'AI draft' : 'Manual'}
                  </span>
                  {c.approved && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700">Approved</span>}
                </div>
                <textarea className="input min-h-[150px] font-[450] leading-relaxed" value={c.content} onChange={(e) => update(i, { content: e.target.value, approved: false })} />
                <input
                  className="input mt-2 text-xs text-sky-700"
                  placeholder="#hashtags separated by spaces"
                  value={c.hashtags.join(' ')}
                  onChange={(e) => update(i, { hashtags: e.target.value.split(/\s+/).filter(Boolean), approved: false })}
                />
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => approve(i)} disabled={!c.content.trim()} className={c.approved ? 'btn-ghost' : 'btn-navy'}>
                    <Check className="h-4 w-4" /> {c.approved ? 'Unapprove' : 'Approve'}
                  </button>
                  <button type="button" className="btn-ghost" disabled={!!busy} onClick={() => run([c.platform], [c.style], i)}>
                    {busy === `re-${i}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Regenerate
                  </button>
                  <button type="button" className="btn-ghost" onClick={() => { navigator.clipboard.writeText(fullText(c)); setCopied(i); setTimeout(() => setCopied(null), 1500); }}>
                    <Copy className="h-4 w-4" /> {copied === i ? 'Copied' : 'Copy'}
                  </button>
                  <button type="button" className="ml-auto text-slate-400 hover:text-red-600" aria-label="Delete caption" onClick={() => onChange(captions.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className={`mt-2 text-right text-xs ${over ? 'font-semibold text-red-600' : 'text-slate-400'}`}>
                  {fullText(c).length.toLocaleString()} / {p?.captionLimit.toLocaleString()} characters
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
