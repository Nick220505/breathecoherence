import { notFound } from 'next/navigation';
import { ApiReferenceReact } from '@scalar/api-reference-react';

import '@scalar/api-reference-react/style.css';

export default function ApiDocsPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <ApiReferenceReact
      configuration={{ _integration: 'nextjs', url: '/openapi.json' }}
    />
  );
}
