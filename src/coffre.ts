// Tout le chiffrement de Lueur, avec la seule API Web Crypto du navigateur (aucun algorithme maison).
// - Une clé de données aléatoire (AES-GCM 256) chiffre le journal entier.
// - Cette clé est rangée dans une « boîte » fermée par le code (PBKDF2) et, si on l'active, dans une autre fermée par Face ID.
//   Changer de code ne referme donc que sa boîte : le journal n'est pas rechiffré.
// - Ni le code ni la clé ne sont jamais enregistrés en clair.

export type Octets = Uint8Array<ArrayBuffer>;
export type Boite = { iv: Octets; data: ArrayBuffer };
export type Cles = {
  v: 1;
  /** Un numéro au hasard propre à cette installation : réactiver Face ID remplace la clé d'accès au lieu d'en ajouter une. */
  moi: Octets;
  code: Boite & { sel: Octets; tours: number };
  /** sel : ce qu'on demande à Face ID de transformer en secret ; id : la clé d'accès à utiliser. */
  face?: Boite & { sel: Octets; id: Octets };
};

export const TOURS = 1_000_000;
export const CODE_MIN = 8;

const enOctets = (t: string) => new TextEncoder().encode(t) as Octets;
export const alea = (n: number): Octets => crypto.getRandomValues(new Uint8Array(n));

/** Le même code avec un accent codé autrement, ou un espace en trop à la fin, doit donner la même clé. */
export const codePropre = (code: string) => code.normalize('NFKC').trim();

async function fermer(cle: CryptoKey, clair: BufferSource, etiquette: string): Promise<Boite> {
  const iv = alea(12); // neuf à chaque chiffrement
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enOctets(etiquette) }, cle, clair);
  return { iv, data };
}

/** Renvoie null si la clé n'est pas la bonne, ou si le contenu a été abîmé. */
async function ouvrir(cle: CryptoKey, boite: Boite, etiquette: string): Promise<ArrayBuffer | null> {
  try {
    return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: boite.iv, additionalData: enOctets(etiquette) }, cle, boite.data);
  } catch (e) {
    if (e instanceof DOMException && e.name === 'OperationError') return null;
    throw e;
  }
}

async function cleDuCode(code: string, sel: Octets, tours: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enOctets(codePropre(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: tours },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function cleDeFace(secret: BufferSource): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enOctets('lueur/face/v1') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

async function boiteDuCode(brute: Octets, code: string, tours: number): Promise<Cles['code']> {
  const sel = alea(16);
  return { sel, tours, ...(await fermer(await cleDuCode(code, sel, tours), brute, 'lueur/cle/code')) };
}

/** Premier lancement : une clé de données neuve, enfermée par le code. */
export async function creerCles(code: string, tours = TOURS): Promise<{ cles: Cles; brute: Octets }> {
  const brute = alea(32);
  return { cles: { v: 1, moi: alea(16), code: await boiteDuCode(brute, code, tours) }, brute };
}

export async function ouvrirAvecCode(cles: Pick<Cles, 'code'>, code: string): Promise<Octets | null> {
  const clair = await ouvrir(await cleDuCode(code, cles.code.sel, cles.code.tours), cles.code, 'lueur/cle/code');
  return clair && new Uint8Array(clair);
}

export async function changerCode(cles: Cles, brute: Octets, code: string, tours = TOURS): Promise<Cles> {
  return { ...cles, code: await boiteDuCode(brute, code, tours) };
}

export async function ajouterFace(cles: Cles, brute: Octets, id: Octets, sel: Octets, secret: BufferSource): Promise<Cles> {
  return { ...cles, face: { id, sel, ...(await fermer(await cleDeFace(secret), brute, 'lueur/cle/face')) } };
}

export async function ouvrirAvecFace(cles: Cles, secret: BufferSource): Promise<Octets | null> {
  if (!cles.face) return null;
  const clair = await ouvrir(await cleDeFace(secret), cles.face, 'lueur/cle/face');
  return clair && new Uint8Array(clair);
}

export const cleDonnees = (brute: Octets) => crypto.subtle.importKey('raw', brute, 'AES-GCM', false, ['encrypt', 'decrypt']);

/** etiquette : ce que contient la boîte. Il faut la même pour la rouvrir. */
export const chiffrer = (cle: CryptoKey, contenu: unknown, etiquette = 'lueur/journal') => fermer(cle, enOctets(JSON.stringify(contenu)), etiquette);

/** Renvoie null si le contenu ne s'ouvre pas avec cette clé. */
export async function dechiffrer(cle: CryptoKey, boite: Boite, etiquette = 'lueur/journal'): Promise<unknown> {
  const clair = await ouvrir(cle, boite, etiquette);
  return clair && JSON.parse(new TextDecoder().decode(clair));
}
