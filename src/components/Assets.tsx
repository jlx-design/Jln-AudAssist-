import { useRef, useState } from 'react';
import { UploadCloud, FileText, Film, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import type { AssetKind, LocalFile } from '../lib/campaignStore';
import { guessKind } from '../lib/campaignStore';

const KINDS: { id: AssetKind; name: string }[] = [
  { id: 'video', name: 'Advertising video' },
  { id: 'photo', name: 'Property photo' },
  { id: 'flyer', name: 'Flyer / poster' },
  { id: 'graphic', name: 'Promotional graphic' },
  { id: 'document', name: 'Marketing document' },
];

const ACCEPT = 'image/*,video/*,application/pdf,.doc,.docx,.ppt,.pptx';
const MAX_BYTES = 1024 * 1024 * 1024; // 1 GB per file

export function Dropzone({ onFiles }: { onFiles: (files: LocalFile[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);

  const take = (list: FileList | null) => {
    if (!list) return;
    const ok: LocalFile[] = [];
    const bad: string[] = [];
    Array.from(list).forEach((file) => {
      if (file.size > MAX_BYTES) { bad.push(`${file.name} is larger than 1 GB`); return; }
      ok.push({
        localId: crypto.randomUUID(), file, kind: guessKind(file),
        previewUrl: file.type.startsWith('image/') || file.type.startsWith('video/') ? URL.createObjectURL(file) : undefined,
      });
    });
    setRejected(bad);
    if (ok.length) onFiles(ok);
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
        className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
          over ? 'border-gold-500 bg-gold-50' : 'border-slate-300 bg-gradient-to-b from-white to-slate-50 hover:border-gold-400'
        }`}
      >
        <div className="mb-3 rounded-2xl bg-navy-900 p-4 text-gold-300 shadow-lg"><UploadCloud className="h-8 w-8" /></div>
        <p className="text-lg font-semibold text-navy-900">Drop your marketing materials here</p>
        <p className="mt-1 text-sm text-slate-500">Videos, property photos, flyers, posters, graphics and documents. Multiple files at once, up to 1 GB each.</p>
        <span className="btn-gold mt-5">Choose files</span>
      </button>
      <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
      {rejected.length > 0 && <p className="mt-2 text-sm text-red-600">{rejected.join('; ')}</p>}
    </div>
  );
}

export function AssetPreview({ f, className = 'h-40' }: { f: LocalFile; className?: string }) {
  const mime = f.file?.type ?? f.asset?.mime_type ?? '';
  if (f.previewUrl && mime.startsWith('image/')) return <img src={f.previewUrl} alt="" className={`w-full object-cover ${className}`} />;
  if (f.previewUrl && mime.startsWith('video/')) return <video src={f.previewUrl} className={`w-full bg-black object-cover ${className}`} controls muted playsInline />;
  return (
    <div className={`flex w-full flex-col items-center justify-center bg-navy-900 text-gold-200 ${className}`}>
      {mime.startsWith('video/') ? <Film className="h-8 w-8" /> : <FileText className="h-8 w-8" />}
      <span className="mt-1 text-xs uppercase tracking-wide">{mime.split('/')[1] ?? 'file'}</span>
    </div>
  );
}

export function AssetGrid({ files, onChange, onRemove }: {
  files: LocalFile[];
  onChange: (localId: string, patch: Partial<LocalFile>) => void;
  onRemove: (f: LocalFile) => void;
}) {
  if (!files.length) return null;
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {files.map((f) => {
        const name = f.file?.name ?? f.asset?.file_name ?? 'file';
        const size = f.file?.size ?? f.asset?.size_bytes ?? 0;
        return (
          <div key={f.localId} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <AssetPreview f={f} />
            <div className="space-y-2 p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="truncate text-sm font-medium text-navy-900" title={name}>{name}</p>
                <button type="button" onClick={() => onRemove(f)} className="text-slate-400 hover:text-red-600" aria-label={`Remove ${name}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <select className="input py-1 text-xs" value={f.kind} onChange={(e) => onChange(f.localId, { kind: e.target.value as AssetKind })}>
                  {KINDS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </select>
                <span className="shrink-0 text-xs text-slate-400">{(size / 1024 / 1024).toFixed(1)} MB</span>
              </div>
              {f.asset ? (
                <p className="flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Stored securely</p>
              ) : f.error ? (
                <p className="flex items-center gap-1 text-xs text-red-600"><AlertCircle className="h-3.5 w-3.5" /> {f.error}</p>
              ) : f.progress != null ? (
                <div className="h-1.5 overflow-hidden rounded bg-slate-200"><div className="h-full bg-gold-500" style={{ width: `${f.progress}%` }} /></div>
              ) : (
                <p className="text-xs text-slate-500">Ready to upload when you save</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
