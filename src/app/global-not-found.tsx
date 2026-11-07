import './globals.css';

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-muted-foreground text-sm font-medium">404</p>
          <h1 className="text-3xl font-bold">Page not found</h1>
          <p className="text-muted-foreground max-w-md text-sm">
            The page you are looking for does not exist or has been moved.
          </p>
        </main>
      </body>
    </html>
  );
}
