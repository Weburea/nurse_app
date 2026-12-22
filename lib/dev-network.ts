import { networkInterfaces } from "node:os";

/** This computer's own Wi-Fi addresses, so a phone on the same network can open the dev server. */
export function localNetworkAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .flatMap((net) => (net && net.family === "IPv4" && !net.internal ? [net.address] : []));
}
