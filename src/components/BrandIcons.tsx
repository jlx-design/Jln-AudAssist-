import { siFacebook, siInstagram, siTiktok, siYoutube, siWhatsapp } from 'simple-icons';

const LINKEDIN = 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452z';

const PATHS: Record<string, string> = {
  facebook: siFacebook.path, instagram: siInstagram.path, tiktok: siTiktok.path,
  youtube: siYoutube.path, linkedin: LINKEDIN, whatsapp: siWhatsapp.path,
};

/** Official brand glyphs (Simple Icons) for each supported platform. */
export function BrandIcon({ id, className = 'h-5 w-5' }: { id: string; className?: string }) {
  const d = PATHS[id];
  if (!d) return null;
  return <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden><path d={d} /></svg>;
}

/** Crisp vector emblem: architectural arch with a play mark. */
export function Emblem({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="JLn AudAssist">
      <defs>
        <linearGradient id="emG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F3D894" /><stop offset="1" stopColor="#C59A45" /></linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="#0B1B3F" stroke="url(#emG)" strokeOpacity=".5" />
      <path d="M10 38V23C10 15.3 16.3 10 24 10s14 5.3 14 13v15" fill="none" stroke="url(#emG)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 19.5v12.5l11-6.25z" fill="#fff" />
      <path d="M7 38h34" stroke="url(#emG)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
