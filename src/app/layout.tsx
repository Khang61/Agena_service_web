import type { Metadata, Viewport } from "next";
import { Open_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/i18n/client";
import { getDict, getLang } from "@/i18n/server";
import "./globals.css";

// Open Sans – cùng họ font với cổng dịch vụ gốc, có đủ dấu tiếng Việt.
const openSans = Open_Sans({ variable: "--font-sans", subsets: ["latin", "vietnamese"] });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDict();
  return { title: { default: t.site.title, template: `%s · ${t.site.shortTitle}` }, description: t.site.description };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fafafa" };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [lang, t] = await Promise.all([getLang(), getDict()]);
  return (
    <html lang={lang} className={`${openSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#fafafa]">
        <I18nProvider lang={lang} t={t}>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster position="top-center" richColors closeButton />
        </I18nProvider>
      </body>
    </html>
  );
}
