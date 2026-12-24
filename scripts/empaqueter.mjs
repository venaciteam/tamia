// Vérifie l'extension puis fabrique le .zip à déposer sur GitHub et sur le Chrome Web Store.
// node scripts/empaqueter.mjs [--verifier]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';

const RACINE = join(import.meta.dirname, '..');
const EXT = join(RACINE, 'extension');
const lireJson = (p) => JSON.parse(readFileSync(p, 'utf8'));
const lister = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? lister(p) : [p]; });
const fichiers = lister(EXT).filter((p) => !/(^|[\\/])(\.|Thumbs\.db|desktop\.ini)/.test(relative(EXT, p))).sort();
const erreurs = [];

const manifeste = lireJson(join(EXT, 'manifest.json'));
const fr = lireJson(join(EXT, '_locales/fr/messages.json'));
const en = lireJson(join(EXT, '_locales/en/messages.json'));
if (Object.keys(fr).sort().join() !== Object.keys(en).sort().join()) erreurs.push('_locales : les clés du français et de l’anglais diffèrent');
for (const [langue, m] of [['fr', fr], ['en', en]]) if (m.description.message.length > 132) erreurs.push(`_locales/${langue} : description de plus de 132 caractères`);

// textes.js : mêmes clés dans les deux langues, et toutes les clés demandées par page.js existent
globalThis.document = { documentElement: { lang: 'fr' } };
createRequire(import.meta.url)('node:vm').runInThisContext(readFileSync(join(EXT, 'textes.js'), 'utf8'));
const { t } = globalThis[Symbol.for('arpt-textes')];
const source = readFileSync(join(EXT, 'textes.js'), 'utf8');
const cles = new Set([...source.matchAll(/^ {6}(\w+):/gm)].map((m) => m[1]));
for (const langue of ['fr', 'en']) {
  document.documentElement.lang = langue;
  for (const c of cles) if (t(c) === undefined) erreurs.push(`textes.js : « ${c} » manque en ${langue}`);
}

// Page de réglages : ses fichiers existent, et ses textes aussi.
const pages = [...new Set([manifeste.action?.default_popup, manifeste.options_ui?.page].filter(Boolean))];
const scripts = pages.flatMap((p) => [...readFileSync(join(EXT, p), 'utf8').matchAll(/<script src="([^"]+)"/g)].map((x) => x[1]));
for (const f of [manifeste.background.service_worker, ...scripts]) for (const [, cle] of readFileSync(join(EXT, f), 'utf8').matchAll(/(?:\b(?:m|getMessage)\((?:actif \? )?|\? 'desactiver' : )'(\w+)'/g)) if (!fr[cle]) erreurs.push(`${f} : texte « ${cle} » absent de _locales`);

const musique = [...(readFileSync(join(EXT, manifeste.background.service_worker), 'utf8').match(/SCRIPTS = \[([^\]]+)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1]);
if (!musique.length) erreurs.push('arriere-plan.js : scripts de YouTube Music introuvables');
const declares = [...pages, ...scripts, ...musique, manifeste.background.service_worker, ...manifeste.content_scripts.flatMap((c) => c.js), ...Object.values(manifeste.icons ?? {})];
for (const f of declares) if (!existsSync(join(EXT, f))) erreurs.push(`manifest.json : ${f} n’existe pas`);
if (!manifeste.icons?.['128']) erreurs.push('manifest.json : icône de 128 px absente (exigée par le Store)');
for (const p of [...fichiers, join(RACINE, 'README.md'), join(RACINE, 'CONFIDENTIALITE.md')]) {
  if (!/\.(js|json|md|html)$/.test(p)) continue;
  const texte = readFileSync(p, 'utf8');
  if (/nom provisoire|nom-provisoire/i.test(texte)) erreurs.push(`${relative(RACINE, p)} : nom provisoire encore présent`);
  if (/\/Users\/|[A-Z]:\\/.test(texte)) erreurs.push(`${relative(RACINE, p)} : chemin d’une machine`);
}

if (erreurs.length) { console.error(erreurs.map((e) => `✗ ${e}`).join('\n')); process.exit(1); }
console.log(`✓ ${manifeste.version}, ${fichiers.length} fichiers`);
if (process.argv.includes('--verifier')) process.exit(0);

// Archive .zip minimale, sans dépendance : mêmes octets à chaque fabrication.
const DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
const corps = []; const index = []; let position = 0;
// Le texte de la licence accompagne l’extension.
const contenu = [...fichiers.map((p) => [relative(EXT, p).split(sep).join('/'), p]), ['LICENSE.txt', join(RACINE, 'LICENSE')]];
for (const [chemin, p] of contenu) {
  const nom = Buffer.from(chemin);
  const brut = readFileSync(p); const compresse = deflateRawSync(brut, { level: 9 });
  const champs = Buffer.alloc(26);
  champs.writeUInt16LE(20, 0); champs.writeUInt16LE(0x0800, 2); champs.writeUInt16LE(8, 4); champs.writeUInt16LE(0, 6); champs.writeUInt16LE(DATE, 8);
  champs.writeUInt32LE(crc32(brut), 10); champs.writeUInt32LE(compresse.length, 14); champs.writeUInt32LE(brut.length, 18); champs.writeUInt16LE(nom.length, 22);
  const tete = Buffer.concat([Buffer.from('PK\x03\x04', 'latin1'), champs, nom, compresse]);
  const suite = Buffer.alloc(14); suite.writeUInt32LE(position, 10);
  index.push(Buffer.concat([Buffer.from('PK\x01\x02\x14\x00', 'latin1'), champs, suite, nom]));
  corps.push(tete); position += tete.length;
}
const table = Buffer.concat(index); const fin = Buffer.alloc(22);
fin.write('PK\x05\x06', 0, 'latin1'); fin.writeUInt16LE(contenu.length, 8); fin.writeUInt16LE(contenu.length, 10); fin.writeUInt32LE(table.length, 12); fin.writeUInt32LE(position, 16);

const nom = fr.nom.message.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\W+/g, '-');
const base = process.env.VENACITY_BUILD ?? (process.platform === 'darwin' ? join(homedir(), 'Library/Caches/venacity-build') : join(process.env.LOCALAPPDATA ?? homedir(), 'venacity-build'));
const sortie = join(base, 'sorties', `${nom}-${manifeste.version}`);
mkdirSync(sortie, { recursive: true });
writeFileSync(join(sortie, `${nom}.zip`), Buffer.concat([...corps, table, fin]));
console.log(join(sortie, `${nom}.zip`));
