import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/open-sans';
import './globals.css';
export const metadata: Metadata = {
  title: 'Garage 99', description: 'Manutenção do Civic 1999', robots: { index: false, follow: false },
  icons: { icon: '/icone-192.png', apple: '/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'Garage 99', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#07090C' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
