import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type AppRoute =
  | { page: 'overview' }
  | { page: 'studio'; presetTab?: 'text' | 'pdf' }
  | { page: 'library' }
  | { page: 'watch'; id: string }
  | { page: 'analytics' }
  | { page: 'settings' };

interface RouterContextValue {
  path: string;
  route: AppRoute;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue>({
  path: '/',
  route: { page: 'overview' },
  navigate: () => {},
});

export function parseRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/overview') return { page: 'overview' };
  if (clean === '/studio') return { page: 'studio' };
  if (clean === '/library') return { page: 'library' };
  if (clean === '/analytics') return { page: 'analytics' };
  if (clean === '/settings') return { page: 'settings' };
  if (clean.startsWith('/watch/')) {
    const id = decodeURIComponent(clean.slice('/watch/'.length));
    if (id) return { page: 'watch', id };
  }
  return { page: 'overview' };
}

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname) return;
    window.history.pushState({}, '', to);
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const route = parseRoute(path);

  return (
    <RouterContext.Provider value={{ path, route, navigate }}>
      {children}
    </RouterContext.Provider>
  );
};

export function useRouter() {
  return useContext(RouterContext);
}
