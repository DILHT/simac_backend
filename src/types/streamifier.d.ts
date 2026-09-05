/**
 * streamifier ships no types. Minimal shim for what we use.
 */
declare module "streamifier" {
  import { Readable } from "node:stream";
  export function createReadStream(
    buffer: Buffer,
    options?: Record<string, unknown>,
  ): Readable;
  const _default: { createReadStream: typeof createReadStream };
  export default _default;
}