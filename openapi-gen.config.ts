import { defineConfig } from 'next-openapi-gen';

export default defineConfig({
  openapi: '3.0.0',
  info: {
    title: 'BreatheCoherence API',
    version: '1.0.0',
    description: 'E-commerce platform API documentation',
  },
  apiDir: 'src/app/api',
  routerType: 'app',
  schemaDir: 'src/features',
  schemaType: 'zod',
  schemaFiles: ['./docs/openapi-schemas.json'],
  outputFile: 'openapi.json',
  outputDir: './public',
  docsUrl: 'api-docs',
  includeOpenApiRoutes: false,
  ignoreRoutes: [],
  debug: false,
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'better-auth.session_token',
        description:
          'Better Auth session cookie (prefixed with __Secure- over HTTPS)',
      },
    },
  },
  security: [{ cookieAuth: [] }],
});
