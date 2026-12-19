import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

export function isPublicAddress(value: string): boolean {
  try {
    const address = ipaddr.process(value);

    if (address.range() !== "unicast") return false;

    if (address.kind() === "ipv6") {
      const ipv6 = address as ipaddr.IPv6;

      return (
        ipv6.match(ipaddr.IPv6.parse("2000::"), 3) &&
        !ipv6.match(ipaddr.IPv6.parse("2001::"), 23) &&
        !ipv6.match(ipaddr.IPv6.parse("2002::"), 16) &&
        !ipv6.match(ipaddr.IPv6.parse("2001:db8::"), 32) &&
        !ipv6.match(ipaddr.IPv6.parse("3fff::"), 20)
      );
    }

    return true;
  } catch {
    return false;
  }
}

export function isAllowedHostname(value: string): boolean {
  const hostname = value
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "")
    .toLowerCase();

  if (isIP(hostname)) {
    return isPublicAddress(hostname);
  }

  return (
    hostname.includes(".") &&
    hostname !== "localhost" &&
    !hostname.endsWith(".localhost") &&
    !hostname.endsWith(".local") &&
    !hostname.endsWith(".internal") &&
    hostname !== "home.arpa" &&
    !hostname.endsWith(".home.arpa")
  );
}
