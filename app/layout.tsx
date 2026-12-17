import type { Metadata } from 'next';
import './globals.css';
import { ShuffleProvider } from '../lib/ShuffleContext';
import { ThemeProvider } from '../components/ThemeProvider';

export const metadata: Metadata = {
  title: 'ShuffleGrid — Security Operations',
  description: 'A calm command center for managed security operations.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body suppressHydrationWarning><ThemeProvider><ShuffleProvider>{children}</ShuffleProvider></ThemeProvider></body></html>;
}
