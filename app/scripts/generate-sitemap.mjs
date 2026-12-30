// Writes public/sitemap.xml from the live catalogue. Runs before every build.
// If the server cannot be reached, the existing sitemap is kept and the build goes on.
import { writeFileSync } from 'node:fs'
import { readFileSync } from 'node:fs'

const SITE = 'https://uni-style-fe.vercel.app'
const API = 'https://uni-style-be.vercel.app'
const PAGES = ['/', '/shop', '/blog', '/faqs', '/privacy-policy', '/terms-and-conditions']
const file = new URL('../public/sitemap.xml', import.meta.url)

async function getJson(path) {
  const res = await fetch(API + path, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`${path} answered ${res.status}`)
  return res.json()
}

async function getDetailPaths() {
  const blog = readFileSync(new URL('../src/data/blog.ts', import.meta.url), 'utf8')
  const paths = [...blog.matchAll(/^\s+slug: '([^']+)'/gm)].map((m) => `/blog/${m[1]}`)
  let seen = 0
  for (let page = 1; ; page++) {
    const { products, total } = await getJson(`/api/products?limit=100&page=${page}`)
    paths.push(...products.map((p) => `/product/${encodeURIComponent(p.slug)}`))
    seen += products.length
    if (products.length === 0 || seen >= total) return paths
  }
}

const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

try {
  const paths = [...new Set([...PAGES, ...(await getDetailPaths())])]
  const urls = paths.map((p) => `  <url><loc>${escapeXml(SITE + p)}</loc></url>`).join('\n')
  writeFileSync(
    file,
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
  )
  console.log(`Sitemap written: ${paths.length} pages`)
} catch (err) {
  console.warn(`Sitemap not updated, keeping the old one: ${err.message}`)
}
