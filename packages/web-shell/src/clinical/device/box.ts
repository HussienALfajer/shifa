// What is kept on the device, closed (slice A-07-16, ADR-0057): AES-GCM under the member's own key.
// The box's name is part of it, so one moved to another place, or to another row, does not open.

export interface Box {
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
}

const algorithm = (iv: Uint8Array<ArrayBuffer>, name: string) => ({
  name: 'AES-GCM',
  iv,
  additionalData: new TextEncoder().encode(name),
});

export async function seal(key: CryptoKey, name: string, data: BufferSource): Promise<Box> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, data: await crypto.subtle.encrypt(algorithm(iv, name), key, data) };
}

/** Rejects for another key, another name, or a damaged box. */
export const unseal = (key: CryptoKey, name: string, { iv, data }: Box): Promise<ArrayBuffer> =>
  crypto.subtle.decrypt(algorithm(iv, name), key, data);

export const sealJson = (key: CryptoKey, name: string, value: unknown): Promise<Box> =>
  seal(key, name, new TextEncoder().encode(JSON.stringify(value)));

export const unsealJson = async <T>(key: CryptoKey, name: string, box: Box): Promise<T> =>
  JSON.parse(new TextDecoder().decode(await unseal(key, name, box))) as T;
