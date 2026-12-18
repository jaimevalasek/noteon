import { useEffect, useState } from 'react';

/**
 * Roteador por hash. Rotas em inglês (`source-code-language-convention.md`); o
 * vocabulário do produto vive nas strings de interface.
 */
export type RouteName = 'noteons' | 'noteon';

export interface Route {
  name: RouteName;
  arg: string | null;
  params: Record<string, string>;
}

const KNOWN: RouteName[] = ['noteons', 'noteon'];

/** Hash desconhecido devolve `null`; o casco cai no catálogo. */
export function parseHash(hash: string): Route | null {
  const cleaned = hash.replace(/^#\/?/, '');
  if (!cleaned) return null;
  const [path, query = ''] = cleaned.split('?');
  const [name, arg] = path.split('/');
  if (!KNOWN.includes(name as RouteName)) return null;

  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(query)) params[key] = value;

  return { name: name as RouteName, arg: arg || null, params };
}

export function navigate(path: string): void {
  const hash = `#${path.startsWith('/') ? path : `/${path}`}`;
  if (hash === window.location.hash) return;

  const previous = parseHash(window.location.hash);
  window.location.hash = hash;
  if (previous) {
    window.history.replaceState({ ...window.history.state, noteonCanGoBack: true }, '');
  }
}

export function goBack(fallback: string): void {
  // A direct link can have a browser history entry from outside NoteOn.
  if (window.history.state?.noteonCanGoBack === true) window.history.back();
  else navigate(fallback);
}

export function useRoute(): Route | null {
  const [route, setRoute] = useState<Route | null>(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export const routes = {
  /**
   * O catálogo, opcionalmente num workspace. O workspace ativo mora na rota, e
   * não em estado de sessão: recarregar reabre onde o autor estava, e o link
   * volta para o mesmo espaço.
   */
  noteons: (workspaceId?: string) =>
    workspaceId ? `/noteons?workspace=${encodeURIComponent(workspaceId)}` : '/noteons',
  noteon: (noteonId: string) => `/noteon/${noteonId}`
};
