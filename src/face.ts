// Face ID : l'iPhone garde une « clé d'accès », et la transforme en secret (extension PRF) une fois le visage reconnu.
// Ce secret ferme une deuxième boîte autour de la clé de données. Il n'est jamais enregistré.
import { alea, type Octets } from './coffre.ts';

type Resultat = BufferSource | undefined;
export type CleFace = { id: Octets; sel: Octets };

export async function faceDisponible(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch { return false; }
}

const secretDe = (c: Credential | null): Resultat => (c as PublicKeyCredential | null)?.getClientExtensionResults().prf?.results?.first;

let enCours: AbortController | null = null;
export const annulerFace = () => enCours?.abort();
/** La fenêtre de Face ID est-elle à l'écran ? (on ne verrouille pas pendant ce temps) */
export const faceEnCours = () => enCours !== null;

/** Une seule demande à la fois : la nouvelle annule l'ancienne. */
async function demande<T>(f: (signal: AbortSignal) => Promise<T>): Promise<T> {
  annulerFace();
  const moi = (enCours = new AbortController());
  try { return await f(moi.signal); } finally { if (enCours === moi) enCours = null; }
}

/** Crée la clé d'accès. secret est vide si l'iPhone ne le donne qu'à la demande suivante. */
export async function creerFace(moi: Octets): Promise<CleFace & { secret: Resultat }> {
  const sel = alea(32);
  const c = await demande((signal) => navigator.credentials.create({
    signal,
    publicKey: {
      challenge: alea(32), timeout: 120_000, attestation: 'none',
      rp: { name: 'Lueur', id: location.hostname },
      user: { id: moi, name: 'Lueur', displayName: 'Lueur' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' },
      extensions: { prf: { eval: { first: sel } } },
    },
  })) as PublicKeyCredential;
  return { id: new Uint8Array(c.rawId), sel, secret: secretDe(c) };
}

/** Demande le visage, et renvoie le secret (vide si cet iPhone ne sait pas le faire). */
export async function demanderFace({ id, sel }: CleFace): Promise<Resultat> {
  return secretDe(await demande((signal) => navigator.credentials.get({
    signal,
    publicKey: {
      challenge: alea(32), timeout: 120_000, rpId: location.hostname, userVerification: 'required',
      allowCredentials: [{ type: 'public-key', id, transports: ['internal'] }],
      extensions: { prf: { eval: { first: sel } } },
    },
  })));
}

/** Prévient l'iPhone que cette clé d'accès ne sert plus, s'il sait l'entendre. */
export function oublierFace(id: Octets) {
  const P = window.PublicKeyCredential as unknown as { signalUnknownCredential?: (o: { rpId: string; credentialId: string }) => Promise<void> } | undefined;
  const credentialId = btoa(String.fromCharCode(...id)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  P?.signalUnknownCredential?.({ rpId: location.hostname, credentialId }).catch(() => {});
}
