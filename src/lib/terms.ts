import type { Row, Store } from "@/data/store";

type Term = Row<"terms">;

/** In the student's order. Terms made at the same place are sorted by name, so "Fall" is before "Winter". */
export const sortTerms = (terms: Term[]): Term[] =>
  [...terms].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name, undefined, { numeric: true }));

/** The id of the term with this name, made when it does not exist yet. An empty name means no term. */
export async function termId(store: Store, name: string): Promise<string | null> {
  const wanted = name.trim();
  if (!wanted) return null;
  // Asked again, not taken from the screen: the same name twice would be refused by the database.
  const terms = await store.list("terms");
  const found = terms.find((term) => term.name.toLowerCase() === wanted.toLowerCase());
  if (found) return found.id;
  const [added] = await store.insert("terms", [{ name: wanted, position: Math.max(0, ...terms.map((term) => term.position)) + 1 }]);
  return added.id;
}
