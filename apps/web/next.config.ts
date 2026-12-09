import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  transpilePackages: [
    '@smartwater/config',
    '@smartwater/types',
    '@smartwater/ui',
    '@smartwater/utils',
    '@smartwater/validation',
  ],
};

export default nextConfig;
