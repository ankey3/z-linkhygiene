import Script from "next/script";
import "./globals.css";

// Set your Google AdSense Publisher ID here for SSR <head> script injection
const ADSENSE_PUBLISHER_ID = "ca-pub-3167331009919004";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://linkhygiene.com";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "LinkHygiene — Free AI Broken Link Checker & Full-Domain SEO Auditor",
    template: "%s | LinkHygiene",
  },
  description:
    "Free broken link checker and full-domain SEO auditor for HTTP and HTTPS websites. Crawl all pages in batches and optimize for Google, ChatGPT, Perplexity, and AI Overviews.",
  keywords: [
    "broken link checker",
    "full domain seo audit",
    "http seo checker",
    "ai readiness checker",
    "aeo",
    "geo",
    "aio",
    "sxo",
    "sitemap crawler",
    "technical seo tool",
  ],
  authors: [{ name: "LinkHygiene" }],
  creator: "LinkHygiene",
  publisher: "LinkHygiene",
  category: "SEO & Web Analytics",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  verification: {
    google: "N_HDtyu634wtiWW40VuntPW5RM8PyiMce3Y2zZWaXoI",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "LinkHygiene",
    locale: "en_US",
    title: "LinkHygiene — Free AI Broken Link Checker & Full-Domain SEO Auditor",
    description:
      "Audit every page linked to your HTTP or HTTPS domain in smart batches. Check broken links, SEO, and AI search readiness.",
    images: [
      {
        url: "/logo.png",
        width: 1200,
        height: 630,
        alt: "LinkHygiene Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "LinkHygiene — Free AI Broken Link Checker & Full-Domain SEO Auditor",
    description:
      "Audit every page linked to your HTTP or HTTPS domain in smart batches. Check broken links, SEO, and AI search readiness.",
    images: ["/logo.png"],
  },
};

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "LinkHygiene",
    url: SITE_URL,
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "LinkHygiene",
    url: SITE_URL,
    applicationCategory: "SEOApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    description: metadata.description,
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "How does LinkHygiene audit an entire domain without hitting crawl limits?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "LinkHygiene discovers internal pages linked to your domain (or imports your sitemap.xml) and automatically splits them into configurable batches of 3, 5, or 8 pages.",
        },
      },
      {
        "@type": "Question",
        name: "Does LinkHygiene support both HTTP and HTTPS websites?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. You can audit both http:// and https:// public websites. LinkHygiene also flags missing HTTPS encryption in Technical SEO.",
        },
      },
    ],
  },
];

export default function RootLayout({ children }) {
  const validPub = /^ca-pub-\d{10,20}$/.test(ADSENSE_PUBLISHER_ID.trim());
  return (
    <html lang="en">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Script
          id="gtm-script"
          async
          strategy="afterInteractive"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-59ZGT8PK"
        />
        <Script id="gtm-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
          `}
        </Script>
        {validPub && (
          <Script
            id="adsense-init"
            async
            strategy="afterInteractive"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_PUBLISHER_ID.trim()}`}
            crossOrigin="anonymous"
          />
        )}
        {children}
      </body>
    </html>
  );
}
