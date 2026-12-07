import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env, sql, s3, BUCKET, activity, refreshCampaignStatus } from './shared';

const GRAPH = `https://graph.facebook.com/${env.META_GRAPH_VERSION ?? 'v23.0'}`;
const MAX_ATTEMPTS = 3;

interface PostRow {
  id: string; user_id: string; campaign_id: string; platform: string; content: string; asset_ids: string[];
  status: string; attempts: number; social_account_id: string | null; title: string;
}
interface Asset { id: string; storage_key: string; mime_type: string | null; kind: string }
export interface PublishResult { id: string; platform: string; status: string; error?: string; url?: string }

class PublishError extends Error {
  constructor(message: string, public transient: boolean, public manual = false) { super(message); }
}

async function mediaUrl(a: Asset) {
  // Platforms fetch media from a URL; give them a short-lived signed link to the private object.
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: a.storage_key }), { expiresIn: 3 * 3600 });
}

async function graph(path: string, params: Record<string, string>) {
  const r = await fetch(`${GRAPH}/${path}`, { method: 'POST', body: new URLSearchParams(params) });
  const j = (await r.json().catch(() => ({}))) as { id?: string; post_id?: string; error?: { message: string; code: number; is_transient?: boolean } };
  if (!r.ok || j.error) {
    const code = j.error?.code ?? r.status;
    const transient = !!j.error?.is_transient || [1, 2, 4, 17, 32, 341, 613].includes(code) || r.status >= 500;
    const expired = code === 190;
    throw new PublishError(expired ? 'Access expired. Reconnect this account.' : `Platform error: ${j.error?.message ?? r.statusText}`, transient);
  }
  return j;
}

async function publishFacebook(pageId: string, token: string, text: string, assets: Asset[]) {
  const video = assets.find((a) => a.mime_type?.startsWith('video/'));
  const images = assets.filter((a) => a.mime_type?.startsWith('image/'));
  if (video) {
    const r = await graph(`${pageId}/videos`, { file_url: await mediaUrl(video), description: text, access_token: token });
    return { id: r.id!, url: `https://www.facebook.com/${pageId}/videos/${r.id}` };
  }
  if (images.length === 1) {
    const r = await graph(`${pageId}/photos`, { url: await mediaUrl(images[0]), caption: text, access_token: token });
    return { id: r.post_id ?? r.id!, url: `https://www.facebook.com/${r.post_id ?? r.id}` };
  }
  if (images.length > 1) {
    const ids: string[] = [];
    for (const img of images.slice(0, 10)) {
      const r = await graph(`${pageId}/photos`, { url: await mediaUrl(img), published: 'false', access_token: token });
      ids.push(r.id!);
    }
    const params: Record<string, string> = { message: text, access_token: token };
    ids.forEach((id, i) => { params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id }); });
    const r = await graph(`${pageId}/feed`, params);
    return { id: r.id!, url: `https://www.facebook.com/${r.id}` };
  }
  const r = await graph(`${pageId}/feed`, { message: text, access_token: token });
  return { id: r.id!, url: `https://www.facebook.com/${r.id}` };
}

async function publishInstagram(igId: string, token: string, text: string, assets: Asset[]) {
  const img = assets.find((a) => a.mime_type === 'image/jpeg' || a.mime_type === 'image/jpg');
  if (!img) {
    throw new PublishError('Direct Instagram publishing currently supports JPEG photos. Reels/videos and other formats arrive in Phase 2. Please post this one manually.', false, true);
  }
  const container = await graph(`${igId}/media`, { image_url: await mediaUrl(img), caption: text.slice(0, 2200), access_token: token });
  const r = await graph(`${igId}/media_publish`, { creation_id: container.id!, access_token: token });
  return { id: r.id!, url: undefined as string | undefined };
}

const PHASE2: Record<string, string> = {
  tiktok: 'Direct TikTok publishing needs TikTok Content Posting API approval and arrives in Phase 2. Please post manually; the caption is ready to copy.',
  youtube: 'Direct YouTube uploads arrive in Phase 2. Please upload manually; the description is ready to copy.',
  linkedin: 'Direct LinkedIn Page publishing arrives in Phase 2. Please post manually; the caption is ready to copy.',
  whatsapp: 'WhatsApp does not allow posting status updates by API. Share the message manually or use your click-to-chat link.',
};

export async function publishPosts(ids: string[], uid: string | null): Promise<PublishResult[]> {
  if (!ids.length) return [];
  // Claim the posts atomically so a cron run and a manual "publish now" can't double-post.
  const claimed = (uid
    ? await sql`update public.scheduled_posts sp set status = 'publishing', attempts = attempts + 1, updated_at = now()
        from public.campaigns c where sp.id = any(${ids}) and sp.user_id = ${uid} and sp.status in ('scheduled','failed') and c.id = sp.campaign_id and not c.is_demo
        returning sp.id, sp.user_id, sp.campaign_id, sp.platform, sp.content, sp.asset_ids, sp.status, sp.attempts, sp.social_account_id, c.title`
    : await sql`update public.scheduled_posts sp set status = 'publishing', attempts = attempts + 1, updated_at = now()
        from public.campaigns c where sp.id = any(${ids}) and sp.status = 'scheduled' and c.id = sp.campaign_id and not c.is_demo
        returning sp.id, sp.user_id, sp.campaign_id, sp.platform, sp.content, sp.asset_ids, sp.status, sp.attempts, sp.social_account_id, c.title`) as PostRow[];

  const results: PublishResult[] = [];
  for (const p of claimed) {
    try {
      if (PHASE2[p.platform]) throw new PublishError(PHASE2[p.platform], false, true);
      const acct = (await sql`select a.id, a.external_id, a.status, t.access_token from public.social_accounts a
          left join private.social_tokens t on t.social_account_id = a.id
          where a.user_id = ${p.user_id} and a.platform = ${p.platform} and a.status = 'connected'
            and (${p.social_account_id}::uuid is null or a.id = ${p.social_account_id})
          order by a.connected_at desc limit 1`) as { id: string; external_id: string; access_token: string | null }[];
      if (!acct.length || !acct[0].access_token) {
        throw new PublishError(`No connected ${p.platform} account. Connect one under Social Media Connections, or post manually.`, false, true);
      }
      const assets = p.asset_ids.length
        ? ((await sql`select id, storage_key, mime_type, kind from public.assets where id = any(${p.asset_ids}) and user_id = ${p.user_id}`) as Asset[]).filter((a) => a.kind !== 'document')
        : [];
      const out = p.platform === 'facebook'
        ? await publishFacebook(acct[0].external_id, acct[0].access_token, p.content, assets)
        : await publishInstagram(acct[0].external_id, acct[0].access_token, p.content, assets);
      // Only now, after the platform confirmed, mark it published.
      await sql`update public.scheduled_posts set status = 'published', published_at = now(), external_post_id = ${out.id},
        external_url = ${out.url ?? null}, last_error = null, social_account_id = ${acct[0].id} where id = ${p.id}`;
      await activity(p.user_id, 'publish', `Published “${p.title}” to ${p.platform}`, p.campaign_id);
      results.push({ id: p.id, platform: p.platform, status: 'published', url: out.url });
    } catch (e) {
      const pe = e instanceof PublishError ? e : new PublishError(`Unexpected error: ${e instanceof Error ? e.message : e}`, true);
      let status: string;
      if (pe.manual) {
        status = 'manual_required';
        await sql`update public.scheduled_posts set status = 'manual_required', last_error = ${pe.message} where id = ${p.id}`;
      } else if (pe.transient && p.attempts < MAX_ATTEMPTS) {
        status = 'scheduled';
        const retryAt = new Date(Date.now() + p.attempts * 5 * 60_000);
        await sql`update public.scheduled_posts set status = 'scheduled', scheduled_at = ${retryAt}, last_error = ${`${pe.message} Retrying automatically.`} where id = ${p.id}`;
      } else {
        status = 'failed';
        await sql`update public.scheduled_posts set status = 'failed', last_error = ${pe.message} where id = ${p.id}`;
        await activity(p.user_id, 'error', `Publishing “${p.title}” to ${p.platform} failed: ${pe.message}`, p.campaign_id);
      }
      results.push({ id: p.id, platform: p.platform, status, error: pe.message });
    }
    await refreshCampaignStatus(p.campaign_id);
  }
  return results;
}
