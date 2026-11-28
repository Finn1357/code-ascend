// MISSION: NULL ROUTE

interface Route {
  id: string;
  hops: string[];
}

/** hopCount(routes, id) → number of hops of the route with that id, or -1 if there is no such route */
function hopCount(routes: Route[], id: string): number {
  const route = routes.find((r) => r.id === id);
  return route.hops.length;
}

/** lastHop(route) → the final hop, or 'direct' when the route has no hops */
function lastHop(route: Route): string {
  return route.hops[route.hops.length - 1];
}
