import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// RFC 9116 (SS-141): the file needs a Contact and an Expires date, and the date must still be in the
// future. When it expires this test fails on purpose: renew the date (docs/SECURITY.md) once a year.
describe("/.well-known/security.txt", () => {
  const text = readFileSync("public/.well-known/security.txt", "utf8");
  const field = (name: string) =>
    text
      .split("\n")
      .filter((line) => line.startsWith(`${name}:`))
      .map((line) => line.slice(name.length + 1).trim());

  it("has a contact that is a web address", () => {
    const contacts = field("Contact");
    expect(contacts.length).toBeGreaterThan(0);
    for (const contact of contacts) expect(contact).toMatch(/^(https:\/\/|mailto:)/);
  });

  it("expires in the future, within a year or so, in the format of the RFC", () => {
    const [expires] = field("Expires");
    expect(expires).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
    const when = Date.parse(expires);
    expect(when).toBeGreaterThan(Date.now());
    expect(when).toBeLessThan(Date.now() + 400 * 24 * 3600 * 1000);
  });
});
