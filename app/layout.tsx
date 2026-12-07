import type { Metadata } from "next";
import { Lato } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { DemoBanner } from "@/components/layout/demo-banner";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { DemoStoreProvider } from "@/lib/demo/demo-store";
import { SolanaProvider } from "@/components/wallet/solana-provider";
import { getPublicEnv } from "@/lib/config/env";

const lato = Lato({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  variable: "--font-sans",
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
    <html lang="en" suppressHydrationWarning className={`${lato.variable} dark`}>
      <body className="flex min-h-screen flex-col font-sans font-normal">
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
