import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@smartwater/config',
    '@smartwater/types',
    '@smartwater/ui',
    '@smartwater/utils',
    '@smartwater/validation',
  ],
};

export default nextConfig;
