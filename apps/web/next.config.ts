import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@homecare/shared-types'],
};

export default nextConfig;
