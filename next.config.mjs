const apiOrigin = process.env.API_ORIGIN ?? 'http://127.0.0.1:4000';
export default {
  experimental: {cpus: 2},
  async rewrites() {
    return [{source: '/api/v1/:path*', destination: `${apiOrigin}/api/v1/:path*`}];
  }
};
