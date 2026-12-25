import { AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';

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
    <motion.p
      id={id}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="text-destructive flex items-center gap-1 text-sm"
    >
      <AlertCircle className="h-4 w-4" />
      {message}
    </motion.p>
  );
}
