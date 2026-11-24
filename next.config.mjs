/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1'],
  output: process.env.NODE_ENV === 'development' ? undefined : 'export',
  ...(process.env.NODE_ENV === 'development' && process.env.WORKBENCH_EDITOR_PORT ? {
    async rewrites() { return [{ source: '/api/editor/:path*', destination: `http://127.0.0.1:${process.env.WORKBENCH_EDITOR_PORT}/api/editor/:path*` }] },
  } : {}),
  ...(process.env.NEXT_DEV_DIST_DIR && process.env.NODE_ENV === 'development' ? {distDir:process.env.NEXT_DEV_DIST_DIR} : {}),
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  env: { NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH || '' },
  experimental: { cpus: 2 },
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
}

export default nextConfig
