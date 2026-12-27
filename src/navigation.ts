import type { DocItem, QRPayloadType, ScreenType } from './types.ts';

export type Route =
  | { screen: 'viewer' | 'edit-pdf'; fileId: string; page?: number; editPage?: number }
  | { screen: 'qr'; type?: QRPayloadType }
  | { screen: Exclude<ScreenType, 'viewer' | 'edit-pdf' | 'qr'> };

export function openFile(file: DocItem): Route {
  return file.type === 'qr'
    ? { screen: 'qr', type: file.qrType }
    : { screen: 'viewer', fileId: file.id };
}

export function shortcut(screen: ScreenType, files: DocItem[], type?: QRPayloadType): Route {
  switch (screen) {
    case 'viewer':
    case 'edit-pdf': {
      const file = files.find(f => screen === 'viewer' ? f.type !== 'qr' : f.type === 'pdf');
      return file ? { screen, fileId: file.id } : { screen: 'files' };
    }
    case 'qr': return { screen, type };
    default: return { screen };
  }
}

export const previewTools = {
  merge: 'Merge PDF', split: 'Split PDF', compress: 'Compress PDF', 'pdf-images': 'PDF to Images',
};

const paths = {
  home: '/', pdf: '/pdf', 'qr-tools': '/qr', files: '/files', settings: '/settings',
  tools: '/tools', scanner: '/scanner', gallery: '/pdf/images-to-pdf',
  'pdf-open': '/pdf/view', 'pdf-crop': '/pdf/crop', 'pdf-edit': '/pdf/edit', rotate: '/pdf/rotate',
  merge: '/pdf/merge', split: '/pdf/split', compress: '/pdf/compress', 'pdf-images': '/pdf/to-images',
  'qr-scan': '/qr/scan', 'qr-location': '/qr/location',
} satisfies Record<Exclude<ScreenType, 'viewer' | 'edit-pdf' | 'qr'>, string>;

export function routeUrl(route: Route) {
  if ('fileId' in route) {
    const path = route.screen === 'viewer' ? paths['pdf-open'] : paths['pdf-edit'];
    const query = new URLSearchParams();
    if (route.page) query.set('page', String(route.page));
    if (route.editPage) query.set('edit', String(route.editPage));
    return path + '/' + encodeURIComponent(route.fileId) + (query.size ? '?' + query : '');
  }
  if (route.screen === 'qr') return '/qr/generate' + (route.type ? '/' + route.type : '');
  return paths[route.screen];
}

export function parseRoute(url: URL): Route {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/qr/location') return { screen: 'qr', type: 'location' };
  for (const [screen, value] of Object.entries(paths)) {
    if (path === value) return { screen: screen as keyof typeof paths };
  }
  const qr = path.match(/^\/qr\/generate(?:\/(url|text|wifi|contact|email|phone|location))?$/);
  if (qr) return { screen: 'qr', type: qr[1] as QRPayloadType | undefined };
  const pdf = path.match(/^\/pdf\/(view|edit)\/([a-zA-Z0-9_-]+)$/);
  if (pdf) {
    const route: Route = { screen: pdf[1] === 'view' ? 'viewer' : 'edit-pdf', fileId: pdf[2] };
    const page = Number(url.searchParams.get('page'));
    const edit = Number(url.searchParams.get('edit'));
    if (Number.isSafeInteger(page) && page > 0) route.page = page;
    if (Number.isSafeInteger(edit) && edit > 0) route.editPage = edit;
    return route;
  }
  return { screen: 'home' };
}
