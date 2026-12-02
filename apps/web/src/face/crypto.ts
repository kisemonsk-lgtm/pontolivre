const encoder = new TextEncoder();

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function toBufferSource(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function importKey(keyBase64: string): Promise<CryptoKey> {
  const raw = fromBase64(keyBase64);
  return crypto.subtle.importKey('raw', toBufferSource(raw), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export interface EncryptedDescriptor {
  iv: string;
  data: string;
}

export async function encryptDescriptor(
  descriptor: Float32Array,
  keyBase64: string,
): Promise<EncryptedDescriptor> {
  const key = await importKey(keyBase64);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new Uint8Array(descriptor);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toBufferSource(iv) },
    key,
    toBufferSource(plain),
  );
  return { iv: toBase64(iv), data: toBase64(new Uint8Array(cipher)) };
}

export async function decryptDescriptor(
  template: { iv: string; data: string; dims?: number },
  keyBase64: string,
): Promise<Float32Array> {
  const key = await importKey(keyBase64);
  const iv = fromBase64(template.iv);
  const cipher = fromBase64(template.data);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toBufferSource(iv) },
    key,
    toBufferSource(cipher),
  );
  return new Float32Array(plain);
}

export function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  const length = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < length; index++) {
    const valueA = a[index] ?? 0;
    const valueB = b[index] ?? 0;
    dot += valueA * valueB;
    normA += valueA * valueA;
    normB += valueB * valueB;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function averageDescriptors(descriptors: Float32Array[]): Float32Array {
  if (descriptors.length === 0) return new Float32Array(0);
  const length = descriptors[0]?.length ?? 0;
  const result = new Float32Array(length);
  for (const descriptor of descriptors) {
    for (let index = 0; index < length; index++) {
      result[index] = (result[index] ?? 0) + (descriptor[index] ?? 0) / descriptors.length;
    }
  }
  return result;
}

/** Mantém compatibilidade com o TextEncoder em ambientes de teste. */
export const textEncoder = encoder;
