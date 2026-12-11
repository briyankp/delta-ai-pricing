import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Delta — Pricing & Margin Intelligence for AI-Native Founders",
  description:
    "Pricing and margin intelligence tool for AI-native founders and CFOs — built on Stripe Billing, Meters, Test Clocks, Credit Grants & Checkout.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-[#FAFBFD] font-sans text-[#0A2540] antialiased selection:bg-[#635BFF]/15 selection:text-[#635BFF]">
        {children}
      </body>
    </html>
  );
}
