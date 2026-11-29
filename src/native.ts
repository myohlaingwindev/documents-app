import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const toBase64 = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b);
});

// On the phone: opens the share sheet, where you pick an app to open or send the file.
// In a desktop browser: downloads the file.
export async function openOrShare(blob: Blob, name: string) {
  if (!Capacitor.isNativePlatform()) {
    // iPhone/Android browser: try the share sheet first (lets you "Save to Files"), then fall back to a download
    const file = new File([blob], name, { type: blob.type || 'application/octet-stream' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; }
      catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    const u = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); return;
  }
  const safe = name.replace(/[^\w.\- ]+/g, '_');
  const w = await Filesystem.writeFile({ path: safe, data: await toBase64(blob), directory: Directory.Cache });
  await Share.share({ title: name, url: w.uri });
}
