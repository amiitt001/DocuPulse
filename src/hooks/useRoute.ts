import { useEffect, useState } from 'react';
import { parseRoute, routeUrl, type Route } from '../navigation';

const readRoute = () => parseRoute(new URL(window.location.href));

export function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    function restore() {
      setRoute(readRoute());
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  function go(next: Route, replace = false) {
    const path = routeUrl(next);
    if (path === location.pathname + location.search) return;
    const depth = history.state?.docuPulseDepth ?? 0;
    if (replace) history.replaceState({ docuPulseDepth: depth }, '', path);
    else history.pushState({ docuPulseDepth: depth + 1 }, '', path);
    setRoute(next);
    if (route.screen !== next.screen) window.scrollTo(0, 0);
  }

  function back() {
    if (history.state?.docuPulseDepth) history.back();
    else if ('fileId' in route && route.editPage) go({ ...route, editPage: undefined }, true);
    else go({ screen: 'home' }, true);
  }
  return { route, go, back };
}
