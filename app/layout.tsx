import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { brandColor, siteDescription, siteName, siteTitle, siteUrl } from "@/lib/site";
import "./globals.css";

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: siteTitle,
  description: siteDescription,
  applicationName: siteName,
  creator: "Ayuma Studio",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName,
    title: siteTitle,
    description: siteDescription,
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
  },
  appleWebApp: { title: siteName },
};

export const viewport: Viewport = {
  themeColor: brandColor,
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${nunito.variable} h-full`}>
      <body className="flex min-h-full flex-col bg-cream font-sans text-ink antialiased">
        {children}
        <footer className="mx-auto w-full max-w-[480px] px-6 pb-10 text-center text-xs leading-relaxed text-muted">
          <p className="font-bold">DilDown - By Ayuma Studio</p>
          <p className="mt-1">
            Not affiliated with Instagram or Meta. Only download videos you own or have permission to use.
          </p>
        </footer>
      </body>
    </html>
  );
}
