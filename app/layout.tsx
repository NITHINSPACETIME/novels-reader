import type { Metadata, Viewport } from "next";
import {
  Cinzel,
  Cinzel_Decorative,
  Google_Sans_Flex,
  Inter,
  Lora,
  Merriweather,
  Playfair_Display,
  Roboto,
} from "next/font/google";
import { PwaRegister } from "@/components/pwa/PwaInstall";
import { withBasePath } from "@/lib/utils";
import "./globals.css";

const googleSansFlex = Google_Sans_Flex({
  subsets: ["latin"],
  variable: "--font-gsf",
  display: "swap",
  axes: ["ROND"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const merriweather = Merriweather({
  subsets: ["latin"],
  variable: "--font-merriweather",
  display: "swap",
  preload: false,
});

const roboto = Roboto({
  subsets: ["latin"],
  variable: "--font-roboto",
  display: "swap",
  preload: false,
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  display: "swap",
  preload: false,
});

const cinzel = Cinzel({
  subsets: ["latin"],
  variable: "--font-cinzel",
  display: "swap",
  preload: false,
});

const cinzelDeco = Cinzel_Decorative({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-cinzel-deco",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Novels Reader",
  description: "Material 3 Expressive light novel & book metadata database with a 100% local browser reader.",
  applicationName: "Novels Reader",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Novels Reader",
  },
  icons: {
    icon: withBasePath("/icon-192.png"),
    apple: withBasePath("/icon-192.png"),
  },
};

export const viewport: Viewport = {
  themeColor: "#14151b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${googleSansFlex.variable} ${inter.variable} ${playfair.variable} ${merriweather.variable} ${roboto.variable} ${lora.variable} ${cinzel.variable} ${cinzelDeco.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen overflow-x-clip bg-m3-surface text-m3-on-surface font-sans antialiased">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
