import {apiOrigin,embeddedApi} from './lib/runtime-config.js';

export default {
  experimental:{cpus:2},
  async rewrites() {
    if(embeddedApi())return [];
    return {beforeFiles:[{source:'/api/v1/:path*',destination:`${apiOrigin()}/api/v1/:path*`}]};
  }
};
