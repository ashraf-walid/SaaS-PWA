import { Cairo } from "next/font/google";
import "../globals.css";
import ClientWrapper from "@/components/ClientWrapper";
import { ThemeProvider } from "@/components/ThemeProvider";
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AuthProvider } from '@/app/contexts/AuthContext';
import { UserProvider } from '@/app/contexts/UserContext';

const cairo = Cairo({ subsets: ["arabic"] });

export const metadata = {
    title: "ERP SaaS PWA",
    description: "ERP SaaS PWA Application",
    manifest: "/manifest.json",
    appleWebApp: {
        capable: true,
        statusBarStyle: "default",
        title: "ERP SaaS PWA",
    },
};

export default async function LocaleLayout({ children, params }) {
    const { locale } = await params;

    // Validate that the incoming `locale` parameter is valid
    if (!['en', 'ar'].includes(locale)) {
        notFound();
    }

    // Providing all messages to the client
    // side is the easiest way to get started
    const messages = await getMessages();

    return (
        <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} suppressHydrationWarning>
            <body className={cairo.className}>
                <NextIntlClientProvider messages={messages}>
                    <ThemeProvider
                        attribute="class"
                        defaultTheme="system"
                        enableSystem
                        disableTransitionOnChange
                    >
                        <AuthProvider>
                            <UserProvider>
                                <ClientWrapper>
                                    {children}
                                </ClientWrapper>
                            </UserProvider>
                        </AuthProvider>
                    </ThemeProvider>
                </NextIntlClientProvider>
            </body>
        </html>
    );
}
