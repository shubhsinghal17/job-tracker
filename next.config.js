/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['puppeteer']
  },
  images: {
    domains: ['logo.clearbit.com', 'images.unsplash.com']
  }
}

module.exports = nextConfig
