import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import Image from "next/image";
import ayumaLogo from "@/public/brand/ayuma-studio.png";
import { brandColor, siteDescription, siteName, siteTitle, siteUrl } from "@/lib/site";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["opsz"],
  variable: "--font-bricolage",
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
    <html lang="en" className={`${bricolage.variable} h-full`}>
      <body className="flex min-h-full flex-col bg-cream bg-dots font-sans text-ink antialiased">
        {children}
        <footer className="mx-auto flex w-full max-w-[560px] flex-col items-center px-6 pt-4 pb-10 text-center">
          <Image src={ayumaLogo} alt="Ayuma Studio" className="h-8 w-auto" />
          <p className="mt-4 text-xs leading-relaxed text-balance text-muted">
            Not affiliated with Instagram or Meta. Only download videos you own or have permission to use.
          </p>
        </footer>
      </body>
    </html>
  );
}
