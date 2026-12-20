import { build, preview } from 'vite'
for (const [index, provider] of ['posthog', 'vercel', 'preview'].entries()) {
  const outDir = 'dist-' + provider
  await build({
    mode: 'network-test',
    logLevel: 'error',
    build: { outDir },
    define: {
      'import.meta.env.VITE_ANALYTICS_PROVIDER': JSON.stringify(
        provider === 'preview' ? 'posthog' : provider,
      ),
      'import.meta.env.VITE_POSTHOG_HOST': JSON.stringify('https://eu.i.posthog.com'),
      'import.meta.env.VITE_POSTHOG_TOKEN': JSON.stringify('phc_syntheticTest00000000'),
      'import.meta.env.VITE_VERCEL_ENV': JSON.stringify(
        provider === 'preview' ? 'preview' : 'production',
      ),
    },
  })
  await preview({
    build: { outDir },
    preview: { host: '127.0.0.1', port: 4180 + index, strictPort: true },
  })
}
