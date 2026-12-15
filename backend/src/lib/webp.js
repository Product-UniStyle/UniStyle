import sharp from 'sharp';
import { S3Client, GetObjectCommand, HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';

// Product photos are shown as WebP copies (much smaller files). The original
// upload is always kept at products/<name>.<ext>; its WebP copy lives at
// products/webp/<name>.webp. These settings match the one-off bulk conversion.
const WEBP_OPTIONS = { quality: 85, effort: 4, smartSubsample: true };
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const ORIGINAL_KEY = /^products\/([A-Za-z0-9._-]+)\.(png|jpe?g)$/i;

let client;
const s3 = () =>
  (client ??= new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  }));

const bucket = () => process.env.AWS_S3_BUCKET;
const host = () => `${bucket()}.s3.${process.env.AWS_REGION}.amazonaws.com`;
const publicUrl = (key) => `https://${host()}/${key}`;

// The S3 key of one of our own original product photos, or null for anything
// else (other websites, Google Drive, GIFs, photos that are already WebP).
function originalKey(url) {
  if (!bucket() || typeof url !== 'string') return null;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.host !== host()) return null;
  const key = decodeURIComponent(parsed.pathname.slice(1));
  return ORIGINAL_KEY.test(key) ? key : null;
}

async function exists(key) {
  try {
    await s3().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return true;
  } catch (err) {
    const status = err?.$metadata?.httpStatusCode;
    if (status === 404 || status === 403) return false; // 403 = missing, when listing isn't allowed
    throw err;
  }
}

// Returns the WebP link for one of our PNG/JPG product photos, making the WebP
// copy on S3 first if it isn't there yet. Any other link is returned unchanged.
export async function ensureWebpCopy(url) {
  const key = originalKey(url);
  if (!key) return url;
  const webpKey = key.replace(ORIGINAL_KEY, 'products/webp/$1.webp');
  if (!(await exists(webpKey))) {
    const original = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
    const webp = await sharp(Buffer.from(await original.Body.transformToByteArray()))
      .webp(WEBP_OPTIONS)
      .toBuffer();
    await s3().send(
      new PutObjectCommand({
        Bucket: bucket(),
        Key: webpKey,
        Body: webp,
        ContentType: 'image/webp',
        CacheControl: CACHE_CONTROL,
      })
    );
  }
  return publicUrl(webpKey);
}

// Same as ensureWebpCopy, but never fails: if the copy can't be made, the
// original link is kept (the photo still shows, just as the larger file).
export async function webpLinkOrOriginal(url) {
  try {
    return await ensureWebpCopy(url);
  } catch (err) {
    console.error(`WebP copy failed for ${url}: ${err.message}`);
    return url;
  }
}

// Swaps every photo link of these products (main photos and colour photos) for
// its WebP copy, in place. Used when importing products from a sheet. A few
// photos are converted at a time so a big sheet doesn't overload the server.
export async function useWebpLinks(products, atATime = 6) {
  const lists = products.flatMap((p) => [p.images, ...(p.colors ?? []).map((c) => c.images)]).filter(Array.isArray);
  const urls = [...new Set(lists.flat())].filter((url) => originalKey(url));
  const webpFor = new Map();
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++];
      webpFor.set(url, await webpLinkOrOriginal(url));
    }
  };
  await Promise.all(Array.from({ length: Math.min(atATime, urls.length) }, worker));
  for (const list of lists) {
    list.forEach((url, i) => {
      if (webpFor.has(url)) list[i] = webpFor.get(url);
    });
  }
  return products;
}
