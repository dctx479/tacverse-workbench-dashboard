import {authConfiguration} from './src/lib/auth-config.mjs'
const auth=authConfiguration(process.env.NEXT_PUBLIC_AUTH_PASSWORD_HASH||'')
/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1'],
  output: process.env.NODE_ENV === 'development' ? undefined : 'export',
  ...(process.env.NODE_ENV === 'development' && process.env.WORKBENCH_EDITOR_PORT ? {
    async rewrites() { return [{ source: '/api/editor/:path*', destination: `http://127.0.0.1:${process.env.WORKBENCH_EDITOR_PORT}/api/editor/:path*` }] },
  } : {}),
  ...(process.env.NODE_ENV === 'development' ? {distDir:process.env.NEXT_DEV_DIST_DIR || '.cache/next-dev'} : {}),
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  env: { NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH || '',NEXT_PUBLIC_AUTH_PASSWORD_HASH:auth.passwordHash },
  experimental: { cpus: 2 },
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
}

export default nextConfig
