import { Loader2 } from 'lucide-react';

export default function CustomBlendLoading() {
  return (
    <div className="container mx-auto flex min-h-[50vh] items-center justify-center px-4 py-8">
      <Loader2 className="text-primary h-12 w-12 animate-spin" />
    </div>
  );
}
