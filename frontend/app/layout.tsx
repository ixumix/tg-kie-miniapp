import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kie.ai Image Generator',
  description: 'Telegram Mini App for AI image generation',
  viewport: 'width=device-width, initial-scale=1, maximum-scale=1',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <head>
        <script src="https://telegram.org/js/telegram-web-app.js"></script>
      </head>
      <body>{children}</body>
    </html>
  );
}
