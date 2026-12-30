import { useEffect } from 'react'

export const SITE_URL = 'https://uni-style-fe.vercel.app'
const SITE_NAME = 'UniStyle'

function setTag(selector: string, attribute: 'content' | 'href', value: string) {
  document.head.querySelector(selector)?.setAttribute(attribute, value)
}

/** Sets what Google and browser tabs show for this page. Does nothing until the title is known. */
export function usePageSeo(title?: string, description?: string) {
  useEffect(() => {
    if (!title) return
    const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`
    document.title = fullTitle
    setTag('meta[property="og:title"]', 'content', fullTitle)

    const url = SITE_URL + window.location.pathname
    setTag('link[rel="canonical"]', 'href', url)
    setTag('meta[property="og:url"]', 'content', url)

    if (description) {
      const clean = description.replace(/\s+/g, ' ').trim()
      const text = clean.length > 160 ? `${clean.slice(0, 157).trimEnd()}...` : clean
      setTag('meta[name="description"]', 'content', text)
      setTag('meta[property="og:description"]', 'content', text)
    }
  }, [title, description])
}
