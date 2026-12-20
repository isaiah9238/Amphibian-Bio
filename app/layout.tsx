import type {Metadata} from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'Amphibian Bio-Genetics & Chemical Cognition Lab',
  description:
    'An interactive laboratory exploring amphibian intersex biology, genetic breeding simulators, endocrine disruptor analysis, and AI-powered chemical engineering music generation.',
  openGraph: {
    title: 'Amphibian Bio-Genetics & Chemical Cognition Lab',
    description:
      'An interactive laboratory exploring amphibian intersex biology, genetic breeding simulators, endocrine disruptor analysis, and AI-powered chemical engineering music generation.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Amphibian Bio-Genetics & Chemical Cognition Lab',
    description:
      'An interactive laboratory exploring amphibian intersex biology, genetic breeding simulators, endocrine disruptor analysis, and AI-powered chemical engineering music generation.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
