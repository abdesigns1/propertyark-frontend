type Query = Record<string, string | string[] | undefined>;

export function getUsersListState(query: Query) {
  const value = (key: string) =>
    typeof query[key] === "string" ? (query[key] as string) : undefined;
  const page = Number(value("page"));
  return {
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    role: value("role") ?? "all",
    verification: value("verification") ?? "all",
    kyc: value("kyc") ?? "all",
    search: value("search") ?? "",
    stat: value("stat") ?? "all",
  };
}

export function getUsersListQuery(state: ReturnType<typeof getUsersListState>) {
  const query = new URLSearchParams();
  if (state.page > 1) query.set("page", String(state.page));
  for (const key of ["role", "verification", "kyc", "stat"] as const) {
    if (state[key] !== "all") query.set(key, state[key]);
  }
  if (state.search) query.set("search", state.search);
  return query.size ? `?${query.toString()}` : "";
}
