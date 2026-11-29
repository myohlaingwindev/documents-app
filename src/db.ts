// All data lives on the phone (IndexedDB inside the app). Nothing is sent anywhere.
import { get, set, del } from 'idb-keyval';
import JSZip from 'jszip';

export type Client = { id: string; name: string; phone: string; email: string; notes: string };
export type Doc = { id: string; clientId: string; category: string; name: string; size: number; date: string; mime: string };
export type Meta = { clients: Client[]; docs: Doc[]; categories: string[] };

const DEFAULTS = ['ID & passport', 'Contract', 'Invoice', 'Medical', 'Other'];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
let cache: Meta | null = null;

export async function load(): Promise<Meta> {
  if (!cache) cache = (await get('meta')) ?? { clients: [], docs: [], categories: [...DEFAULTS] };
  return cache!;
}
async function save(m: Meta) { cache = m; await set('meta', m); }

export async function addClient(c: Omit<Client, 'id'>) {
  const m = await load(); if (!c.name.trim()) return 'Name is required.';
  await save({ ...m, clients: [...m.clients, { ...c, name: c.name.trim(), id: uid() }] }); return null;
}
export async function updateClient(id: string, c: Omit<Client, 'id'>) {
  const m = await load(); if (!c.name.trim()) return 'Name is required.';
  await save({ ...m, clients: m.clients.map(x => (x.id === id ? { ...c, name: c.name.trim(), id } : x)) }); return null;
}
export async function deleteClient(id: string) {
  const m = await load();
  for (const d of m.docs.filter(d => d.clientId === id)) await del('f:' + d.id);
  await save({ ...m, clients: m.clients.filter(c => c.id !== id), docs: m.docs.filter(d => d.clientId !== id) });
}
export async function addDocs(clientId: string, category: string, files: File[]) {
  const m = await load(); const docs = [...m.docs];
  for (const f of files) {
    const id = uid(); await set('f:' + id, f);
    docs.push({ id, clientId, category, name: f.name, size: f.size, mime: f.type || 'application/octet-stream', date: new Date().toISOString().slice(0, 10) });
  }
  await save({ ...m, docs });
}
export const getBlob = (id: string) => get<Blob>('f:' + id);
export async function deleteDoc(id: string) { const m = await load(); await del('f:' + id); await save({ ...m, docs: m.docs.filter(d => d.id !== id) }); }
export async function moveDoc(id: string, category: string) { const m = await load(); await save({ ...m, docs: m.docs.map(d => (d.id === id ? { ...d, category } : d)) }); }

export async function addCategory(name: string) {
  const m = await load(); name = name.trim();
  if (!name) return 'Enter a category name.';
  if (m.categories.some(c => c.toLowerCase() === name.toLowerCase())) return 'That category already exists.';
  await save({ ...m, categories: [...m.categories, name] }); return null;
}
export async function renameCategory(old: string, name: string) {
  const m = await load(); name = name.trim();
  if (!name) return 'Enter a category name.';
  if (m.categories.some(c => c !== old && c.toLowerCase() === name.toLowerCase())) return 'That category already exists.';
  await save({ ...m, categories: m.categories.map(c => (c === old ? name : c)), docs: m.docs.map(d => (d.category === old ? { ...d, category: name } : d)) }); return null;
}
export async function deleteCategory(name: string) {
  const m = await load();
  if (m.docs.some(d => d.category === name)) return 'This category still has files. Move or delete them first.';
  await save({ ...m, categories: m.categories.filter(c => c !== name) }); return null;
}

export async function exportZip() {
  const m = await load(); const z = new JSZip(); z.file('data.json', JSON.stringify(m));
  for (const d of m.docs) { const b = await getBlob(d.id); if (b) z.file('files/' + d.id, b); }
  return z.generateAsync({ type: 'blob' });
}
export async function importZip(file: File) {
  const z = await JSZip.loadAsync(file); const j = z.file('data.json');
  if (!j) return 'This is not a Client Documents backup.';
  const m: Meta = JSON.parse(await j.async('string'));
  for (const d of (await load()).docs) await del('f:' + d.id);
  for (const d of m.docs) { const e = z.file('files/' + d.id); if (e) await set('f:' + d.id, new Blob([await e.async('arraybuffer')], { type: d.mime })); }
  await save(m); return null;
}
