import { useEffect, useState } from 'react';
import * as db from './db';
import type { Meta, Doc, Client } from './db';
import { openOrShare } from './native';

type Run = <T,>(p: Promise<T>) => Promise<T>;
type View = (d: Doc) => void;
const sz = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
const initials = (n: string) => n.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const hash = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cd:' + s)))].map(x => x.toString(16).padStart(2, '0')).join('');

function Lock({ onUnlock }: { onUnlock: () => void }) {
  const [v, setV] = useState(''); const [bad, setBad] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault();
    if ((await hash(v)) === localStorage.getItem('pin')) onUnlock(); else setBad(true);
  }
  return (
    <form className="login" onSubmit={go}>
      <h1>Client Documents</h1>
      <input type="password" inputMode="numeric" placeholder="Enter your PIN" value={v} onChange={e => setV(e.target.value)} autoFocus />
      {bad && <p className="err">Wrong PIN. Try again.</p>}
      <button className="btn primary" type="submit">Unlock</button>
    </form>
  );
}

function Clients({ meta, run, open }: { meta: Meta; run: Run; open: (id: string) => void }) {
  const [find, setFind] = useState(''); const [adding, setAdding] = useState(false);
  const [f, setF] = useState({ name: '', phone: '', email: '', notes: '' }); const [err, setErr] = useState('');
  const s = find.toLowerCase();
  const list = meta.clients.filter(c => !s || `${c.name} ${c.phone} ${c.email}`.toLowerCase().includes(s)).sort((a, b) => a.name.localeCompare(b.name));
  async function add() {
    const e = await run(db.addClient(f));
    if (e) setErr(e); else { setF({ name: '', phone: '', email: '', notes: '' }); setAdding(false); setErr(''); }
  }
  return (
    <>
      <h1>Clients</h1><p className="sub">{meta.clients.length} clients</p>
      <div className="row">
        <input className="grow" type="search" placeholder="Find a client" value={find} onChange={e => setFind(e.target.value)} />
        <button className="btn primary" onClick={() => setAdding(!adding)}>Add client</button>
      </div>
      {adding && (
        <div className="form">
          <input type="text" placeholder="Name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
          <input type="text" placeholder="Phone" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} />
          <input type="email" placeholder="Email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
          {err && <p className="err">{err}</p>}
          <div><button className="btn primary" onClick={add}>Save client</button></div>
        </div>
      )}
      <div className="list">
        {list.length === 0 && <div className="empty">{meta.clients.length ? 'No clients match your search.' : 'No clients yet. Add your first client.'}</div>}
        {list.map(c => {
          const n = meta.docs.filter(d => d.clientId === c.id).length;
          return (
            <div className="item" key={c.id} onClick={() => open(c.id)}>
              <span className="av">{initials(c.name)}</span>
              <div className="main"><b>{c.name}</b><span className="meta">{c.phone}{c.email ? ` · ${c.email}` : ''}</span></div>
              <span className="tag">{n} {n === 1 ? 'file' : 'files'}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function ClientPage({ meta, id, run, view, back }: { meta: Meta; id: string; run: Run; view: View; back: () => void }) {
  const c = meta.clients.find(x => x.id === id);
  const [cat, setCat] = useState(''); const [editing, setEditing] = useState(false); const [form, setForm] = useState<Client | null>(null); const [err, setErr] = useState('');
  if (!c) return <div className="empty">Client not found. <button className="btn link" onClick={back}>Back</button></div>;
  const category = cat || meta.categories[0] || '';
  const docs = meta.docs.filter(d => d.clientId === id);
  const groups = meta.categories.map(k => [k, docs.filter(d => d.category === k)] as const).filter(g => g[1].length);
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    if (!category) { alert('Add a category first (Categories tab).'); return; }
    await run(db.addDocs(id, category, Array.from(files)));
  }
  async function save() {
    const e = await run(db.updateClient(id, form!));
    if (e) setErr(e); else { setEditing(false); setErr(''); }
  }
  return (
    <>
      <button className="btn link" onClick={back}>All clients</button>
      {editing && form ? (
        <div className="form">
          <input type="text" placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          <input type="text" placeholder="Phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
          <input type="email" placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          <input type="text" placeholder="Notes" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
          {err && <p className="err">{err}</p>}
          <div className="row" style={{ margin: 0 }}>
            <button className="btn primary" onClick={save}>Save changes</button>
            <button className="btn" onClick={() => { setEditing(false); setErr(''); }}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          <h1>{c.name}</h1>
          <p className="sub" style={{ margin: 0 }}>{c.phone}{c.email ? ` · ${c.email}` : ''}</p>
          {c.notes && <p className="note" style={{ margin: '4px 0 0' }}>{c.notes}</p>}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => { setForm(c); setEditing(true); }}>Edit details</button>
            <button className="btn del" onClick={async () => { if (confirm('Delete this client and all their files?')) { await run(db.deleteClient(id)); back(); } }}>Delete client</button>
          </div>
        </>
      )}
      <h2 className="pad">Add files</h2>
      <div className="row" style={{ marginTop: 8 }}>
        <select value={category} onChange={e => setCat(e.target.value)} aria-label="Category for new files">{meta.categories.map(k => <option key={k}>{k}</option>)}</select>
        <input id="pick" type="file" multiple hidden onChange={e => { upload(e.target.files); e.target.value = ''; }} />
        <label className="btn primary" htmlFor="pick">Choose files or photos</label>
      </div>
      {groups.length === 0 && <div className="list"><div className="empty">No files yet. Add the first one above.</div></div>}
      {groups.map(([k, ds]) => (
        <div className="cat" key={k}>
          <h2>{k} <span className="tag">{ds.length}</span></h2>
          <div className="list">{ds.map(d => (
            <div className="item nohover" key={d.id}>
              <div className="main"><b>{d.name}</b><span className="meta">{sz(d.size)} · {d.date}</span></div>
              <select value={d.category} onChange={e => run(db.moveDoc(d.id, e.target.value))} aria-label={`Move ${d.name} to another category`}>
                {meta.categories.map(x => <option key={x}>{x}</option>)}
              </select>
              <button className="btn link" onClick={() => view(d)}>Open</button>
              <button className="btn link del" onClick={() => confirm(`Delete ${d.name}?`) && run(db.deleteDoc(d.id))}>Delete</button>
            </div>
          ))}</div>
        </div>
      ))}
    </>
  );
}

function SearchTab({ meta, run, view, open }: { meta: Meta; run: Run; view: View; open: (id: string) => void }) {
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [cl, setCl] = useState('');
  const name = (id: string) => meta.clients.find(c => c.id === id)?.name ?? '(deleted client)';
  const s = q.trim().toLowerCase();
  const res = meta.docs.filter(d => (!cat || d.category === cat) && (!cl || d.clientId === cl) && (!s || `${d.name} ${name(d.clientId)} ${d.category}`.toLowerCase().includes(s)))
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <h1>Search</h1><p className="sub">Find a file by its name or by the client’s name.</p>
      <div className="row">
        <input className="grow" type="search" placeholder="Search files or clients" value={q} onChange={e => setQ(e.target.value)} />
        <select value={cl} onChange={e => setCl(e.target.value)} aria-label="Client"><option value="">All clients</option>{meta.clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={cat} onChange={e => setCat(e.target.value)} aria-label="Category"><option value="">All categories</option>{meta.categories.map(k => <option key={k}>{k}</option>)}</select>
        {(q || cat || cl) && <button className="btn link" onClick={() => { setQ(''); setCat(''); setCl(''); }}>Clear filters</button>}
      </div>
      <p className="note">{res.length} {res.length === 1 ? 'file' : 'files'} found</p>
      <div className="list">
        {res.length === 0 && <div className="empty">Nothing found. Try a shorter word or clear the filters.</div>}
        {res.map(d => (
          <div className="item nohover" key={d.id}>
            <div className="main"><b>{d.name}</b>
              <span className="meta"><a href="#" onClick={e => { e.preventDefault(); open(d.clientId); }}>{name(d.clientId)}</a> · {d.category} · {d.date}</span></div>
            <button className="btn link" onClick={() => view(d)}>Open</button>
            <button className="btn link del" onClick={() => confirm(`Delete ${d.name}?`) && run(db.deleteDoc(d.id))}>Delete</button>
          </div>
        ))}
      </div>
    </>
  );
}

function Categories({ meta, run }: { meta: Meta; run: Run }) {
  const [name, setName] = useState(''); const [edit, setEdit] = useState<string | null>(null); const [val, setVal] = useState(''); const [err, setErr] = useState('');
  async function go(p: Promise<string | null>, done?: () => void) { const e = await run(p); if (e) setErr(e); else { setErr(''); done?.(); } }
  return (
    <>
      <h1>Categories</h1><p className="sub">Group each client’s files by type.</p>
      <div className="row">
        <input className="grow" type="text" placeholder="New category name" value={name} onChange={e => setName(e.target.value)} />
        <button className="btn primary" onClick={() => go(db.addCategory(name), () => setName(''))}>Add category</button>
      </div>
      {err && <p className="err" style={{ marginBottom: 12 }}>{err}</p>}
      <div className="list">
        {meta.categories.map(k => {
          const n = meta.docs.filter(d => d.category === k).length;
          return (
            <div className="item nohover" key={k}>
              {edit === k ? (
                <>
                  <input className="grow" type="text" value={val} autoFocus onChange={e => setVal(e.target.value)} />
                  <button className="btn link" onClick={() => go(db.renameCategory(k, val), () => setEdit(null))}>Save</button>
                  <button className="btn link" onClick={() => { setEdit(null); setErr(''); }}>Cancel</button>
                </>
              ) : (
                <>
                  <div className="main"><b>{k}</b></div>
                  <span className="tag">{n} {n === 1 ? 'file' : 'files'}</span>
                  <button className="btn link" onClick={() => { setEdit(k); setVal(k); setErr(''); }}>Rename</button>
                  <button className="btn link del" onClick={() => confirm(`Delete category “${k}”?`) && go(db.deleteCategory(k))}>Delete</button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Settings({ meta, run }: { meta: Meta; run: Run }) {
  const [pin, setPin] = useState(''); const [hasPin, setHasPin] = useState(!!localStorage.getItem('pin')); const [msg, setMsg] = useState('');
  async function backup() {
    setMsg('Preparing backup…');
    try { await openOrShare(await db.exportZip(), `client-documents-backup-${new Date().toISOString().slice(0, 10)}.zip`); setMsg(''); }
    catch { setMsg('Backup failed. Try again.'); }
  }
  async function restore(f: File | undefined) {
    if (!f || !confirm('Restore replaces everything in this app with the backup. Continue?')) return;
    setMsg('Restoring…');
    try { const e = await run(db.importZip(f)); setMsg(e ?? 'Backup restored.'); } catch { setMsg('Restore failed. Is this a Client Documents backup?'); }
  }
  async function setThePin() {
    if (pin.length < 4) { setMsg('Use a PIN of at least 4 digits.'); return; }
    localStorage.setItem('pin', await hash(pin)); setHasPin(true); setPin(''); setMsg('PIN saved. It will be asked the next time you open the app.');
  }
  return (
    <>
      <h1>Settings</h1><p className="sub">{meta.clients.length} clients · {meta.docs.length} files stored on this phone</p>
      <h2>Backup</h2>
      <p className="note">Your data is only on this phone. If you uninstall the app or lose the phone, it is gone. Save a backup to Google Drive or send it to yourself now and then.</p>
      <div className="row">
        <button className="btn primary" onClick={backup}>Export backup</button>
        <input id="restore" type="file" accept=".zip,application/zip" hidden onChange={e => { restore(e.target.files?.[0]); e.target.value = ''; }} />
        <label className="btn" htmlFor="restore">Restore backup</label>
      </div>
      <h2 className="pad">PIN lock</h2>
      <p className="note">Ask for a PIN when the app opens. If you forget it, the only way back in is to clear the app’s data, which deletes everything, so keep a backup.</p>
      <div className="row">
        <input className="grow" type="password" inputMode="numeric" placeholder={hasPin ? 'New PIN' : 'Choose a PIN'} value={pin} onChange={e => setPin(e.target.value)} />
        <button className="btn primary" onClick={setThePin}>{hasPin ? 'Change PIN' : 'Set PIN'}</button>
        {hasPin && <button className="btn del" onClick={() => { localStorage.removeItem('pin'); setHasPin(false); setMsg('PIN removed.'); }}>Remove PIN</button>}
      </div>
      {msg && <p className="note">{msg}</p>}
    </>
  );
}

export default function App() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [locked, setLocked] = useState(!!localStorage.getItem('pin'));
  const [tab, setTab] = useState<'clients' | 'search' | 'categories' | 'settings'>('clients');
  const [cid, setCid] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const refresh = async () => setMeta({ ...(await db.load()) });
  useEffect(() => { refresh(); }, []);
  const run: Run = async p => { const r = await p; await refresh(); return r; };
  const view: View = async d => {
    const b = await db.getBlob(d.id);
    if (!b) { alert('The file data was not found.'); return; }
    if (d.mime.startsWith('image/')) setPreview({ url: URL.createObjectURL(b), name: d.name }); else await openOrShare(b, d.name);
  };
  const openClient = (id: string) => { setTab('clients'); setCid(id); };
  if (locked) return <Lock onUnlock={() => setLocked(false)} />;
  if (!meta) return <div className="empty">Loading…</div>;
  const tabs: [typeof tab, string][] = [['clients', 'Clients'], ['search', 'Search'], ['categories', 'Categories'], ['settings', 'Settings']];
  return (
    <>
      <div className="wrap">
        {tab === 'clients' && (cid ? <ClientPage meta={meta} id={cid} run={run} view={view} back={() => setCid(null)} /> : <Clients meta={meta} run={run} open={setCid} />)}
        {tab === 'search' && <SearchTab meta={meta} run={run} view={view} open={openClient} />}
        {tab === 'categories' && <Categories meta={meta} run={run} />}
        {tab === 'settings' && <Settings meta={meta} run={run} />}
      </div>
      <nav className="tabs">{tabs.map(([k, label]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); if (k === 'clients') setCid(null); }}>{label}</button>)}</nav>
      {preview && (
        <div className="modal">
          <img src={preview.url} alt={preview.name} />
          <div className="row">
            <button className="btn" onClick={() => db.getBlob(meta.docs.find(d => d.name === preview.name)?.id ?? '').then(b => b && openOrShare(b, preview.name))}>Share or save</button>
            <button className="btn primary" onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }}>Close</button>
          </div>
        </div>
      )}
    </>
  );
}
