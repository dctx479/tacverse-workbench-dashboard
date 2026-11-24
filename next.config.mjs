/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1'],
  output: 'export',
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  env: { NEXT_PUBLIC_BASE_PATH: process.env.NEXT_PUBLIC_BASE_PATH || '' },
  experimental: { cpus: 2 },
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
}

export default nextConfig
