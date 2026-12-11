import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#FAFBFD] font-sans text-[#0A2540] antialiased selection:bg-[#635BFF]/15 selection:text-[#635BFF]">
        {children}
      </body>
    </html>
  );
}
