import type { Script } from "../src/script.ts";

const script: Script = async ({ server }) => {
  if (!server) throw new Error("This script needs a server");
  await server.database("Facets");
  for (const statement of [
    "CREATE DOCUMENT TYPE Car",
    "CREATE PROPERTY Car.brand STRING",
    "CREATE INDEX ON Car (brand) COLUMNAR",
    "INSERT INTO Car (brand, seats) VALUES ('Tata', 5), ('Tata', 7), ('Mahindra', 5), ('Tata', 5)",
  ]) {
    await server.rows("Facets", statement);
  }
  const { body } = await server.command(
    "Facets",
    "sql",
    "SELECT brand, seats FROM Car WHERE seats = 5 FACETS brand TERMS LIMIT 1",
  );
  const facets = body.facets as { brand: { source: string; buckets: { value: string; count: number }[] } };
  return [
    `Rows: ${JSON.stringify(body.result)}`,
    ...facets.brand.buckets.map(({ value, count }) => `${value}: ${count}`),
    `Counted from: ${facets.brand.source}`,
  ].join("\n");
};

export default script;
