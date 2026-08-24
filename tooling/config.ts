import { resolve } from "node:path";

export const config = {
  host: "127.0.0.1",
  port: 12525,

  sourceDirectory: resolve("src"),
  definitionFile: resolve("@types/bitburner.d.ts"),

  targetServer: "home",

  extensions: new Set([".js", ".jsx", ".ts", ".tsx", ".txt"]),
} as const;
