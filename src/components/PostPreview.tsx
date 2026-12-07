import { Heart, MessageCircle, Send, Bookmark, ThumbsUp, Share2, Music2, Play, MoreHorizontal } from 'lucide-react';
import type { LocalFile } from '../lib/campaignStore';
import { AssetPreview } from './Assets';
import { platformById } from '../lib/constants';

interface Props { platform: string; text: string; hashtags: string[]; media: LocalFile[]; accountName: string; link?: string }

const tags = (h: string[]) => h.map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ');

function Media({ media, className }: { media: LocalFile[]; className: string }) {
  if (!media.length) return <div className={`flex items-center justify-center bg-slate-100 text-xs text-slate-400 ${className}`}>No media selected</div>;
  return (
    <div className="relative">
      <AssetPreview f={media[0]} className={className} />
      {media.length > 1 && <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">1/{media.length}</span>}
    </div>
  );
}

export default function PostPreview({ platform, text, hashtags, media, accountName, link }: Props) {
  const p = platformById(platform);
  const body = (
    <p className="whitespace-pre-wrap text-[13px] leading-snug">
      {text || <span className="italic text-slate-400">No approved caption yet</span>}
      {hashtags.length > 0 && <span className="text-sky-700">{'\n\n'}{tags(hashtags)}</span>}
    </p>
  );
  const avatar = <img src="./logo.png" alt="" className="h-8 w-8 rounded-full" />;

  if (platform === 'instagram') {
    return (
      <div className="w-full max-w-[340px] overflow-hidden rounded-xl border bg-white text-slate-900">
        <div className="flex items-center gap-2 px-3 py-2">{avatar}<b className="text-sm">{accountName}</b><MoreHorizontal className="ml-auto h-4 w-4" /></div>
        <Media media={media} className="aspect-square" />
        <div className="flex gap-3 px-3 py-2"><Heart className="h-5 w-5" /><MessageCircle className="h-5 w-5" /><Send className="h-5 w-5" /><Bookmark className="ml-auto h-5 w-5" /></div>
        <div className="max-h-48 overflow-y-auto px-3 pb-3"><b className="text-[13px]">{accountName} </b>{body}</div>
      </div>
    );
  }
  if (platform === 'tiktok') {
    return (
      <div className="relative aspect-[9/16] w-full max-w-[260px] overflow-hidden rounded-xl bg-black text-white">
        <Media media={media} className="absolute inset-0 h-full" />
        <div className="absolute inset-x-0 bottom-0 max-h-[45%] overflow-y-auto bg-gradient-to-t from-black/90 to-transparent p-3 pt-10">
          <b className="text-sm">@{accountName.replace(/\s+/g, '').toLowerCase()}</b>
          <div className="mt-1 text-white">{body}</div>
          <p className="mt-2 flex items-center gap-1 text-xs"><Music2 className="h-3 w-3" /> Original sound</p>
        </div>
      </div>
    );
  }
  if (platform === 'youtube') {
    return (
      <div className="w-full max-w-[380px] overflow-hidden rounded-xl border bg-white">
        <div className="relative"><Media media={media} className="aspect-video" /><Play className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600 p-3 text-white" /></div>
        <div className="p-3">
          <p className="line-clamp-2 text-sm font-semibold">{text.split('\n')[0] || 'Video title'}</p>
          <p className="mt-1 text-xs text-slate-500">{accountName}</p>
          <div className="mt-2 max-h-40 overflow-y-auto rounded-lg bg-slate-100 p-2 text-slate-800">{body}</div>
        </div>
      </div>
    );
  }
  if (platform === 'whatsapp') {
    return (
      <div className="w-full max-w-[340px] rounded-xl bg-[#ECE5DD] p-3">
        <div className="ml-auto max-w-[90%] overflow-hidden rounded-lg rounded-tr-none bg-[#DCF8C6] shadow">
          {media.length > 0 && <Media media={media} className="aspect-[4/3]" />}
          <div className="p-2 text-slate-900">{body}{link && <p className="mt-1 break-all text-[12px] text-sky-700">{link}</p>}</div>
        </div>
      </div>
    );
  }
  // facebook / linkedin
  return (
    <div className="w-full max-w-[380px] overflow-hidden rounded-xl border bg-white text-slate-900">
      <div className="flex items-center gap-2 px-3 py-2">
        {avatar}
        <div><b className="text-sm">{accountName}</b><p className="text-[11px] text-slate-500">{platform === 'linkedin' ? 'Company page · Promoted' : 'Just now · Public'}</p></div>
      </div>
      <div className="max-h-48 overflow-y-auto px-3 pb-2">{body}</div>
      <Media media={media} className="aspect-[4/3]" />
      {link && <div className="border-t bg-slate-50 px-3 py-2 text-xs text-slate-500 break-all">{link}</div>}
      <div className="flex justify-around border-t py-2 text-xs text-slate-600">
        <span className="flex items-center gap-1"><ThumbsUp className="h-4 w-4" /> {platform === 'linkedin' ? 'Like' : 'Like'}</span>
        <span className="flex items-center gap-1"><MessageCircle className="h-4 w-4" /> Comment</span>
        <span className="flex items-center gap-1"><Share2 className="h-4 w-4" /> {platform === 'linkedin' ? 'Repost' : 'Share'}</span>
      </div>
      <p className="sr-only">{p?.name}</p>
    </div>
  );
}
