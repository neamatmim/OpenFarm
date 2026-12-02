/** This machine itself, however an address names it. */
const THIS_MACHINE = /^(?:localhost|127(?:\.\d{1,3}){3}|\[?::1\]?)$/iu;

/** A socket in this machine's own folders, which nothing leaves. */
const isASocket = (host: string) => host.startsWith("/");

/**
 * What an address may ask of the link and be taken at its word. Each encrypts it and, as the driver here reads them,
 * checks who answered; `prefer` settles for neither, and `no-verify` encrypts to whoever answered.
 */
const ENCRYPTED = new Set(["require", "verify-ca", "verify-full"]);

/**
 * Whether what the app and its database say to each other can be read on the way: an address on another machine that
 * does not ask for an encrypted link. Every password hash, phone number, NID and taka the farm keeps crosses it, and
 * with nothing asked the driver sends all of it in the clear.
 */
export const linkIsOpen = (url: string): boolean => {
  let address: URL;
  try {
    address = new URL(url);
  } catch {
    // Not an address anybody can be told about: the database is asked for, and says so itself.
    return false;
  }
  const asked = address.searchParams;
  const named = asked.getAll("host");
  const hosts =
    named.length > 0 ? named : [decodeURIComponent(address.hostname)];
  if (
    hosts.every(
      (host) => host === "" || isASocket(host) || THIS_MACHINE.test(host)
    )
  ) {
    return false;
  }
  const modes = asked.getAll("sslmode");
  return (
    modes.length === 0 ||
    modes.some((mode) => !ENCRYPTED.has(mode)) ||
    // Asks the driver to read `require` as "encrypt, to anybody".
    asked.has("uselibpqcompat")
  );
};

/** What a production server says of such an address before it stops. */
export const THE_LINK_IS_OPEN =
  'DATABASE_URL must ask for an encrypted link to a database on another machine: add ?sslmode=verify-full to it (deploy runbook, "Before the first deploy")';
