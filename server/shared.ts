import { neon } from '@neondatabase/serverless';
import { S3Client } from '@aws-sdk/client-s3';

export const env = process.env as Record<string, string | undefined>;
export const sql = neon(env.DATABASE_URL ?? 'postgresql://unset@localhost/unset');
export const BUCKET = env.ASSETS_BUCKET ?? 'campaign-assets';
export const s3 = new S3Client({ forcePathStyle: true });

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function activity(userId: string, kind: string, message: string, campaignId?: string | null) {
  await sql`insert into public.activity_log (user_id, kind, message, campaign_id) values (${userId}, ${kind}, ${message}, ${campaignId ?? null})`;
}

export async function refreshCampaignStatus(campaignId: string) {
  await sql`update public.campaigns c set status = s.status, updated_at = now() from (
    select case
      when count(*) filter (where status in ('scheduled','publishing')) > 0 then 'scheduled'
      when count(*) filter (where status = 'published') > 0
           and count(*) filter (where status = 'published') = count(*) filter (where status not in ('cancelled')) then 'published'
      when count(*) filter (where status = 'published') > 0 then 'partially_failed'
      when count(*) filter (where status = 'failed') > 0 then 'failed'
      else 'draft' end as status
    from public.scheduled_posts where campaign_id = ${campaignId}) s
    where c.id = ${campaignId}`;
}
