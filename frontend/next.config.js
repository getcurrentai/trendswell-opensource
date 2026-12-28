/** @type {import('next').NextConfig} */

// The app is exported as plain static files (`npm run build` writes them to
// ./out) and served by the local backend, so there is one program to start.
//
// While developing with `npm run dev` the pages come from Next's dev server
// on port 3000 and talk to the backend on another port. In the built app
// both are the same address, so the API address is simply empty.
const isDev = process.env.NODE_ENV === 'development';

const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  // static export has no image optimisation server
  images: { unoptimized: true },
  eslint: { ignoreDuringBuilds: true },
  env: {
    NEXT_PUBLIC_API_ORIGIN: isDev
      ? process.env.NEXT_PUBLIC_API_ORIGIN || 'http://127.0.0.1:3050'
      : '',
  },
};

module.exports = nextConfig;
