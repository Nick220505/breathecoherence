import { AlertCircle } from 'lucide-react';

interface ShippingFieldErrorProps {
  id: string;
  message?: string;
}

export function ShippingFieldError({
  id,
  message,
}: Readonly<ShippingFieldErrorProps>) {
  if (!message) return null;

  return (
    <p
      id={id}
      className="enter-from-top text-destructive flex items-center gap-1 text-sm"
    >
      <AlertCircle className="h-4 w-4" />
      {message}
    </p>
  );
}
