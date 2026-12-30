import { useLocation } from 'react-router-dom'
import { usePageSeo } from '@/lib/seo'

const PAGES: Record<string, [title: string, description: string]> = {
  '/': [
    "UniStyle | University Merchandise and School Uniforms in the UAE",
    "Shop hoodies, t-shirts, caps, bags and uniforms for universities and schools in the UAE at UniStyle.",
  ],
  '/shop': [
    "Shop University Merchandise and School Uniforms",
    "Browse hoodies, sweatshirts, t-shirts, blazers, caps and bags by university or school.",
  ],
  '/blog': [
    "Student Style Blog",
    "Style ideas and stories for students from UniStyle.",
  ],
  '/faqs': [
    "Frequently Asked Questions",
    "Answers to common questions about UniStyle orders, sizes and delivery.",
  ],
  '/privacy-policy': [
    "Privacy Policy",
    "How UniStyle collects, uses and protects your personal information.",
  ],
  '/terms-and-conditions': [
    "Terms and Conditions",
    "The terms for shopping with UniStyle.",
  ],
  '/cart': [
    "Your Cart",
    "Review the items in your UniStyle cart.",
  ],
  '/wishlist': [
    "Your Wishlist",
    "The items you saved on UniStyle.",
  ],
  '/account': [
    "Your Account",
    "Manage your UniStyle account and orders.",
  ],
  '/checkout': [
    "Checkout",
    "Complete your UniStyle order.",
  ],
}

const DEFAULT = PAGES['/']

/** Titles for the fixed pages. Detail pages set their own once their data has loaded. */
export default function RouteSeo() {
  const { pathname } = useLocation()
  const [title, description] = PAGES[pathname.replace(/\/+$/, '') || '/'] ?? DEFAULT
  usePageSeo(title, description)
  return null
}
