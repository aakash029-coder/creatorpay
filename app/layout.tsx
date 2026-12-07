import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { DemoBanner } from "@/components/layout/demo-banner";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { DemoStoreProvider } from "@/lib/demo/demo-store";
import { SolanaProvider } from "@/components/wallet/solana-provider";
import { getPublicEnv } from "@/lib/config/env";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "CreatorPay — Your audience. Your money. One link.",
    template: "%s | CreatorPay",
  },
  description:
    "Accept direct USDC support from your audience with a simple creator payment page powered by Solana.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const env = getPublicEnv();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <SolanaProvider>
            <DemoStoreProvider>
              <DemoBanner mode={env.NEXT_PUBLIC_APP_MODE} />
              <SiteHeader />
              <main className="flex-1">{children}</main>
              <SiteFooter />
            </DemoStoreProvider>
          </SolanaProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
