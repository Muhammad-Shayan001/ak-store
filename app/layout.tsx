import type { Metadata } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { StoreProvider } from "@/components/providers/StoreProvider";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getSiteUrl } from "@/lib/site-url";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

const siteUrl = getSiteUrl() || "https://ak-store-red.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "AK Store — Cosmetics & Handcrafted Bangles",
    template: "%s | AK Store",
  },
  description:
    "Shop velvety matte lipsticks, luminous highlighters, and handcrafted gold-plated & kundan bangles at AK Store.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "AK Store",
    title: "AK Store — Cosmetics & Handcrafted Bangles",
    description:
      "Shop velvety matte lipsticks, luminous highlighters, and handcrafted gold-plated & kundan bangles.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jakarta.variable}`}>
      <body className="min-h-screen flex flex-col bg-cream text-charcoal antialiased">
        <ToastProvider>
          <StoreProvider>
            <Header />
            {!isSupabaseConfigured() && (
              <div
                role="status"
                className="border-y border-[#efd2dc] bg-[#fff1f4] px-4 py-2 text-center text-sm text-[#633b4b]"
              >
                Supabase is not configured. Store data, sign-in, and checkout are unavailable
                until you add the project URL and anon key to .env.local and restart the server.
              </div>
            )}
            <main className="flex-1">{children}</main>
            <Footer />
            <CartDrawer />
          </StoreProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
