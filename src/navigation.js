const PAGE_SLUGS = {
  Overview: 'overview',
  'Voice Assistant': 'voice-assistant',
  Orders: 'orders',
  Customers: 'customers',
  Catalogue: 'catalogue',
  Schedule: 'schedule',
  Payments: 'payments',
};
const SLUG_PAGES = Object.fromEntries(Object.entries(PAGE_SLUGS).map(([page, slug]) => [slug, page]));
const FILTERS = {
  Overview: ['Overview'],
  'Voice Assistant': ['Voice Assistant'],
  Orders: ['All orders', 'Today', 'Upcoming', 'Preparing', 'Completed', 'Unpaid'],
  Customers: ['Customers'],
  Catalogue: ['Catalogue'],
  Schedule: ['Schedule'],
  Payments: ['All payments', 'Unpaid'],
};

export function normalizeWorkspace(page, filter) {
  const safePage = PAGE_SLUGS[page] ? page : 'Overview';
  const safeFilter = FILTERS[safePage].includes(filter) ? filter : FILTERS[safePage][0];
  return { page: safePage, filter: safeFilter };
}

export function workspaceFromLocation(location) {
  const hash = String(location?.hash || '');
  if (!hash.startsWith('#/')) return normalizeWorkspace('Overview', 'Overview');
  const [path, query = ''] = hash.slice(2).split('?');
  const page = SLUG_PAGES[path] || 'Overview';
  const filter = new URLSearchParams(query).get('filter');
  return normalizeWorkspace(page, filter || FILTERS[page][0]);
}

export function workspaceHash(route) {
  const normalized = normalizeWorkspace(route?.page, route?.filter);
  const slug = PAGE_SLUGS[normalized.page];
  const defaultFilter = FILTERS[normalized.page][0];
  return normalized.filter === defaultFilter
    ? `#/${slug}`
    : `#/${slug}?filter=${encodeURIComponent(normalized.filter)}`;
}

export function createWorkspaceNavigation(browserWindow, onChange) {
  const onPopState = () => onChange(workspaceFromLocation(browserWindow.location));
  browserWindow.addEventListener('popstate', onPopState);
  return {
    navigate(page, filter) {
      const route = normalizeWorkspace(page, filter || FILTERS[page]?.[0]);
      const hash = workspaceHash(route);
      if (browserWindow.location.hash !== hash) {
        browserWindow.history.pushState({ bolorder: true, ...route }, '', `${browserWindow.location.pathname}${browserWindow.location.search}${hash}`);
      }
      onChange(route);
      return route;
    },
    dispose() { browserWindow.removeEventListener('popstate', onPopState); },
  };
}

export function filterOrdersForWorkspace(orders, filter, currentDay, hasOutstanding = () => false) {
  return orders.filter((order) => {
    const status = order.lifecycleState || order.status;
    if (filter === 'Today') return order.pickup === currentDay;
    if (filter === 'Upcoming') return order.pickup > currentDay;
    if (filter === 'Preparing') return status === 'Preparing';
    if (filter === 'Completed') return status === 'Completed';
    if (filter === 'Unpaid') return hasOutstanding(order);
    return true;
  });
}
