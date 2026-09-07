import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '贷款额度快估',
    short_name: '额度快估',
    description: '面向客户经理的贷款预估额度测算工具',
    start_url: '/',
    display: 'standalone',
    background_color: '#f2f7f6',
    theme_color: '#073c3a',
    orientation: 'portrait',
    icons: [
      { src: '/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/app-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
