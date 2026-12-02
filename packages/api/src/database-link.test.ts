import { linkIsOpen } from "@OpenFarm/env/database-link";
import { describe, expect, it } from "vitest";

// The app and a managed database talk across somebody else's network: every NID, phone number and taka. With nothing
// asked of the link, the driver sends all of it in the clear, so a production server does not start on such an address.

const ELSEWHERE = "postgresql://openfarm_app:p%40ss@db.example.com:5432/farm";

describe("a link to the database that can be read on the way", () => {
  it.each([
    ELSEWHERE,
    `${ELSEWHERE}?sslmode=disable`,
    `${ELSEWHERE}?sslmode=prefer`,
    `${ELSEWHERE}?sslmode=no-verify`,
    `${ELSEWHERE}?uselibpqcompat=true&sslmode=require`,
    // The last one said is the one the driver keeps.
    `${ELSEWHERE}?sslmode=require&sslmode=disable`,
    // On this machine by its name, and on another by what overrides it.
    "postgresql://a:b@localhost/farm?host=db.example.com",
    // Only looks like this machine.
    "postgresql://a:b@localhost.example.com/farm",
    "postgresql://localhost:b@db.example.com/farm",
  ])("is open: %s", (url) => {
    expect(linkIsOpen(url)).toBe(true);
  });

  it.each([
    `${ELSEWHERE}?sslmode=require`,
    `${ELSEWHERE}?sslmode=verify-ca`,
    `${ELSEWHERE}?options=-c%20x%3Dy&sslmode=verify-full`,
    "postgresql://a:b@localhost:5432/farm",
    "postgresql://a:b@127.0.0.1/farm",
    "postgresql://a:b@[::1]:5432/farm",
    "postgresql:///farm?host=/var/run/postgresql",
    "postgresql://a:b@%2Fvar%2Frun%2Fpostgresql/farm",
  ])("is not: %s", (url) => {
    expect(linkIsOpen(url)).toBe(false);
  });
});
