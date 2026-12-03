import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { createRootMetadata } from "@/lib/site-metadata";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata = createRootMetadata();

export const viewport = {
  themeColor: "#002161",
  colorScheme: "light",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} min-h-screen bg-background font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
