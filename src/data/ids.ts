/** The keys of a data table with their exact type. `Object.keys` alone only promises strings. */
export function idsOf<K extends string>(table: Readonly<Record<K, unknown>>): readonly K[] {
  return Object.keys(table).filter((key): key is K => key in table);
}
