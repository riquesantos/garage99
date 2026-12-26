import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Garage 99', short_name: 'Garage 99', description: 'Manutenção do Civic 1999', lang: 'pt-BR',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#07090C', theme_color: '#07090C',
    icons: [{ src: '/icone-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icone-512.png', sizes: '512x512', type: 'image/png' }],
  };
}
