import type { Punch } from '@pontolivre/shared';

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Hash encadeado sobre os campos imutáveis das batidas, na ordem cronológica.
 * É uma prova de integridade (tamper-evidence), não de autoria: sem um servidor
 * confiável, o próprio cliente poderia recalcular a cadeia. O selo mensal guardado
 * em coleção imutável é o que detecta alterações posteriores.
 */
export async function computeChainHash(punches: Punch[]): Promise<string> {
  const ordered = punches.slice().sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  let previous = '0'.repeat(64);
  for (const punch of ordered) {
    previous = await sha256(
      `${previous}|${punch.id}|${punch.employeeId}|${punch.at}|${punch.status}|${punch.method}|${punch.justification ?? ''}`,
    );
  }
  return previous;
}

export async function verifySeal(punches: Punch[], expected: string | undefined): Promise<boolean> {
  if (!expected) return false;
  return (await computeChainHash(punches)) === expected;
}
