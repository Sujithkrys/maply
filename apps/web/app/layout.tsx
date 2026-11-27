import type { Metadata } from "next";
import { DM_Sans, Sora, JetBrains_Mono, Noto_Sans_Telugu, Noto_Sans_Devanagari } from "next/font/google";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import { Providers } from "@/components/Providers";

const sora = Sora({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-sora", display: "swap" });
const dmSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--f-dmsans", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--f-mono", display: "swap" });
const telugu = Noto_Sans_Telugu({ subsets: ["telugu"], weight: ["400", "500", "600"], variable: "--f-telugu", display: "swap" });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "500", "600"], variable: "--f-deva", display: "swap" });

export const metadata: Metadata = {
  title: "maply · Client-ready layouts, 3D and maps for brokers",
  description: "Turn developer layouts into branded presentations, 3D plot scenes, interiors, facing sheets and location maps.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" className={`${sora.variable} ${dmSans.variable} ${mono.variable} ${telugu.variable} ${deva.variable}`} suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
