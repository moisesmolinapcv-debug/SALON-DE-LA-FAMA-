import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Cinzel, Ultra, Yellowtail } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

// Tipografía de carta coleccionable y museo (PLAN DE TRABAJO §5.3)
const ultra = Ultra({ weight: "400", subsets: ["latin"], variable: "--font-ultra", display: "swap" });
const cinzel = Cinzel({ weight: ["600", "800"], subsets: ["latin"], variable: "--font-cinzel", display: "swap" });
const yellowtail = Yellowtail({ weight: "400", subsets: ["latin"], variable: "--font-yellowtail", display: "swap" });
const barlow = Barlow_Condensed({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-barlow",
  display: "swap",
});

// Dirección pública, necesaria para que la imagen y el enlace de la vista previa sean absolutos. En Vercel se toma la del proyecto.
const SITIO = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3100");
const TITULO = "Salón de la Fama · Trivia de la pelota venezolana";
const DESCRIPCION = "Demuestra cuánto sabes del beisbol profesional venezolano. Retos diarios, rachas y ligas.";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: TITULO,
  description: DESCRIPCION,
  applicationName: "Salón de la Fama",
  appleWebApp: { capable: true, title: "Salón de la Fama", statusBarStyle: "black-translucent" },
  // Vista previa al compartir el enlace (WhatsApp, Telegram, redes); la imagen sale de opengraph-image.jpg
  openGraph: { type: "website", siteName: "Salón de la Fama", locale: "es_VE", title: TITULO, description: DESCRIPCION },
  twitter: { card: "summary_large_image", title: TITULO, description: DESCRIPCION },
};

export const viewport: Viewport = {
  themeColor: "#13233e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-VE"
      className={`${ultra.variable} ${cinzel.variable} ${yellowtail.variable} ${barlow.variable} antialiased`}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
