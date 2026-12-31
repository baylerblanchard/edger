import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/toast-provider";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["600", "700", "800"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#16a34a" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0a09" },
  ],
};

export const metadata: Metadata = {
  title: "Edger | On-Demand Lawncare",
  description:
    "Get your lawn looking perfect with Edger. Book vetted local lawncare pros instantly with transparent pricing.",
  applicationName: "Edger",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Edger",
  },
  openGraph: {
    title: "Edger | On-Demand Lawncare",
    description:
      "Get your lawn looking perfect with Edger. Book vetted local lawncare pros instantly.",
    type: "website",
    url: "https://edger.app",
    siteName: "Edger",
  },
  twitter: {
    card: "summary_large_image",
    title: "Edger | On-Demand Lawncare",
    description: "Get your lawn looking perfect with Edger.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const savedTheme = localStorage.getItem('theme');
                const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                if (savedTheme === 'dark' || (!savedTheme && systemPrefersDark)) {
                  document.documentElement.classList.add('dark');
                } else {
                  document.documentElement.classList.remove('dark');
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body
        className={`${inter.variable} ${plusJakarta.variable} antialiased bg-background text-foreground font-sans min-h-screen`}
      >
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
