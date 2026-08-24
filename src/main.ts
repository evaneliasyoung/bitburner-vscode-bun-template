import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  const money = ns.getServerMoneyAvailable("home");

  ns.tprint(`Home: ${ns.format.number(money)}`);
}
