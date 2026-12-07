import { Lightbulb } from 'lucide-react';
import { AUDIENCES, AUDIENCE_HINTS, LOCATIONS, OBJECTIVES } from '../lib/constants';
import { Chip } from './ui';

interface Props {
  objective: string;
  audiences: string[];
  locations: string[];
  propertyType?: string;
  priceGhs?: number | null;
  onChange: (patch: { objective?: string; audiences?: string[]; target_locations?: string[] }) => void;
}

/** Rule-based starting suggestions from the property type and objective. The user decides. */
export function suggestAudiences(propertyType?: string, objective?: string, price?: number | null): string[] {
  const s = new Set<string>(AUDIENCE_HINTS[propertyType ?? ''] ?? []);
  if (price != null && price >= 3_000_000) { s.add('luxury_buyers'); s.add('intl_investors'); }
  if (objective === 'leads' || objective === 'viewings') s.add('diaspora');
  if (objective === 'awareness') s.add('developments');
  return [...s];
}

export default function AudiencePicker({ objective, audiences, locations, propertyType, priceGhs, onChange }: Props) {
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const suggested = suggestAudiences(propertyType, objective, priceGhs);
  return (
    <div className="space-y-6">
      <div>
        <p className="label">Campaign objective</p>
        <div className="flex flex-wrap gap-2">
          {OBJECTIVES.map((o) => <Chip key={o.id} on={objective === o.id} onClick={() => onChange({ objective: o.id })}>{o.name}</Chip>)}
        </div>
      </div>
      <div>
        <p className="label">Target audiences</p>
        {suggested.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-gold-50 p-3 text-sm text-navy-900">
            <Lightbulb className="h-4 w-4 text-gold-600" />
            <span>Suggested for {propertyType || 'this property'}:</span>
            {suggested.map((id) => (
              <button key={id} type="button" className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-gold-700 ring-1 ring-gold-300 hover:bg-gold-100"
                onClick={() => onChange({ audiences: audiences.includes(id) ? audiences : [...audiences, id] })}>
                + {AUDIENCES.find((a) => a.id === id)?.name}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {AUDIENCES.map((a) => <Chip key={a.id} on={audiences.includes(a.id)} onClick={() => onChange({ audiences: toggle(audiences, a.id) })}>{a.name}</Chip>)}
        </div>
      </div>
      <div>
        <p className="label">Target locations</p>
        <div className="flex flex-wrap gap-2">
          {LOCATIONS.map((l) => <Chip key={l} on={locations.includes(l)} onClick={() => onChange({ target_locations: toggle(locations, l) })}>{l}</Chip>)}
        </div>
      </div>
      <p className="text-xs text-slate-500">
        These settings shape your captions and are prepared for each platform's own ad targeting tools when paid promotion is connected.
        JLn AudAssist never scrapes profiles or identifies individual buyers.
      </p>
    </div>
  );
}
