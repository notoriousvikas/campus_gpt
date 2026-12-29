import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { AuthProvider } from '@/components/auth-provider';
import { AppLoader } from '@/components/AppLoader';

export const metadata: Metadata = {
  title: 'CampusGPT – CIT Admission Assistant',
  description:
    'Your official admission assistant for Campus Institute of Technology (CIT). Ask about courses, eligibility, fees, required documents, deadlines, and scholarships.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <AppLoader />
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
