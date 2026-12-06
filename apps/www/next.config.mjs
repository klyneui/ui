import { createMDX } from 'fumadocs-mdx/next'

const withMDX = createMDX()

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // Static export: the whole site is plain files, served by Cloudflare as static assets.
  output: 'export',
  images: { unoptimized: true },
}

export default withMDX(config)
