import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ajem Sharing Portal",
  description: "Unlock the Family Sharing pro workflow with Ajem Sharing tools.",
  icons: {
    icon: [
      { url: "/icons/ajem-icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/ajem-icon-16.png", sizes: "16x16", type: "image/png" },
    ],
    shortcut: [{ url: "/icons/ajem-icon-32.png" }],
    apple: "/icons/ajem-icon-192.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
