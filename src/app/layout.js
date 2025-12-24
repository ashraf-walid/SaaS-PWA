import { Cairo } from "next/font/google";
import "./globals.css";
import ClientWrapper from "@/components/ClientWrapper";

const cairo = Cairo({ subsets: ["arabic"] });

export const metadata = {
  title: "SaaS and PWA",
  description: "SaaS and PWA",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl">
      <body className={cairo.className}>
        <ClientWrapper>
          {children}
        </ClientWrapper>
      </body>
    </html>
  );
}
