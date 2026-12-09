import type { Metadata } from "next";
import { headers } from "next/headers";
import { Fraunces, Outfit } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { getIdentity } from "../../cursor/identity";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const body = Outfit({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Movie Box",
  description: "Notas e comentários de filmes para o grupo cgg web.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
  themeColor: "#0c0b0a",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headerList = await headers();
  const identity = await getIdentity(headerList);
  const viewerName = identity.verified
    ? identity.name || identity.email || "Membro"
    : undefined;

  return (
    <html lang="pt-BR">
      <body className={`${display.variable} ${body.variable} antialiased`}>
        <div className="page-shell">
          <SiteHeader
            viewerName={viewerName}
            simulated={identity.verified ? identity.simulated === true : false}
          />
          {children}
        </div>
      </body>
    </html>
  );
}
