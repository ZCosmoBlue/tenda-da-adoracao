import type { Metadata } from "next";
import "./globals.css";
const site = new URL("https://tendadaadoracao.com.br");
export const metadata: Metadata = {
  metadataBase: site,
  openGraph: {
    type: "website",
    url: site.href,
    locale: "pt_BR",
    siteName: "Tenda da Adoração",
    title: "Tenda da Adoração | Porto Velho",
    description:
      "Confira os horários dos cultos, próximos eventos e fotos da nossa comunidade em Porto Velho.",
    images: [
      {
        url: new URL("/tenda-compartilhar.jpg", site).href,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "Tenda da Adoração em Porto Velho — Uma igreja reestruturando famílias",
      },
    ],
  },
  title: "Tenda da Adoração | Uma igreja reestruturando famílias",
  description:
    "Conheça a Tenda da Adoração em Porto Velho. Cultos, eventos especiais e fotos da nossa comunidade.",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
