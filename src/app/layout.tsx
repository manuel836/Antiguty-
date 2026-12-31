import { SerwistProvider } from "@serwist/turbopack/react";
import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import {
  APP_NAME,
  APP_TAGLINE,
  DEFAULT_APP_URL,
  THEME_CANVAS_LIGHT_RGB,
  THEME_CANVAS_RGB,
} from "@/shared/config/brand";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const DEFAULT_TITLE = `${APP_NAME} — Entrenamiento de Fuerza Offline-First`;

const THEME_INIT_SCRIPT = `(function(){try{var raw=window.localStorage.getItem("ironledger.preferences.v1");var isLight=false;if(raw){var p=JSON.parse(raw);isLight=p&&p.theme==="light";}document.documentElement.classList.toggle("dark",!isLight);var meta=document.querySelector('meta[name="theme-color"]');if(meta){meta.setAttribute("content",isLight?${JSON.stringify(THEME_CANVAS_LIGHT_RGB)}:${JSON.stringify(THEME_CANVAS_RGB)});}}catch(e){}})();`;

export const metadata: Metadata = {
  metadataBase: new URL(DEFAULT_APP_URL),
  applicationName: APP_NAME,
  title: {
    default: DEFAULT_TITLE,
    template: `%s · ${APP_NAME}`,
  },
  description: APP_TAGLINE,
  openGraph: {
    type: "website",
    locale: "es_MX",
    siteName: APP_NAME,
    title: DEFAULT_TITLE,
    description: APP_TAGLINE,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: APP_TAGLINE,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: APP_NAME,
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: THEME_CANVAS_RGB,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`dark ${plusJakartaSans.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-canvas font-sans text-foreground antialiased">
        <SerwistProvider swUrl="/serwist/sw.js" reloadOnOnline={false}>
          {children}
        </SerwistProvider>
      </body>
    </html>
  );
}
