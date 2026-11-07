import '../globals.css';

interface ApiDocsLayoutProps {
  children: React.ReactNode;
}

export default function ApiDocsLayout({
  children,
}: Readonly<ApiDocsLayoutProps>) {
  return (
    <html>
      <body>{children}</body>
    </html>
  );
}
