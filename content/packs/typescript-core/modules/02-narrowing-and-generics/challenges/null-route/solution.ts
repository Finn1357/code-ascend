interface Route {
  id: string;
  hops: string[];
}

function hopCount(routes: Route[], id: string): number {
  const route = routes.find((r) => r.id === id);
  if (route === undefined) {
    return -1;
  }
  return route.hops.length;
}

function lastHop(route: Route): string {
  return route.hops.at(-1) ?? 'direct';
}
