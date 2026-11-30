// Unzips CV zips in the browser (e.g. "Download all" from an email), so the owner can upload the
// zip as it is. Nothing is uploaded: the PDFs are taken out on this computer and handled like
// individually selected files.
import JSZip from 'jszip';

/** Limits against broken or malicious zips */
const MAX_PDFS_PER_ZIP = 200;
const MAX_UNZIPPED_BYTES = 300 * 1024 * 1024;

export const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
export const isZip = (file: File) => /zip/i.test(file.type) || /\.zip$/i.test(file.name);

export interface ExpandedFiles {
  pdfs: File[];
  /** Files that aren't PDFs (in the selection or inside a zip), with the reason */
  skipped: string[];
}

/** Replace every zip in the selection with the PDFs inside it */
export async function expandSelection(files: File[]): Promise<ExpandedFiles> {
  const pdfs: File[] = [];
  const skipped: string[] = [];
  for (const file of files) {
    if (isPdf(file)) pdfs.push(file);
    else if (isZip(file)) {
      const inner = await pdfsFromZip(file);
      pdfs.push(...inner.pdfs);
      skipped.push(...inner.skipped.map((name) => `${file.name} › ${name}`));
    } else skipped.push(`${file.name} (not a PDF)`);
  }
  return { pdfs, skipped };
}

async function pdfsFromZip(zipFile: File): Promise<ExpandedFiles> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(zipFile, { decodeFileName });
  } catch {
    throw new Error(`"${zipFile.name}" couldn't be opened as a zip file`);
  }

  const pdfs: File[] = [];
  const skipped: string[] = [];
  let total = 0;
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    const path = entry.name;
    const name = path.split('/').pop() ?? path;
    // Extras that zip tools add (macOS resource forks, hidden files)
    if (path.startsWith('__MACOSX/') || name.startsWith('.')) continue;
    if (!/\.pdf$/i.test(name)) {
      skipped.push(`${name} (not a PDF)`);
      continue;
    }
    if (pdfs.length >= MAX_PDFS_PER_ZIP) {
      skipped.push(`${name} (more than ${MAX_PDFS_PER_ZIP} PDFs in one zip)`);
      continue;
    }
    const data = await entry.async('blob');
    total += data.size;
    if (total > MAX_UNZIPPED_BYTES) throw new Error(`"${zipFile.name}" is too large once unzipped (max 300 MB)`);
    pdfs.push(new File([data], name, { type: 'application/pdf', lastModified: entry.date?.getTime() }));
  }
  return { pdfs, skipped };
}

/**
 * File names in zips made on Windows are often not UTF-8 but the old DOS code page 437, which turns
 * "Niemistö" into "Niemist÷" if read naively. Use UTF-8 when the bytes are valid UTF-8, else CP437.
 */
function decodeFileName(bytes: string[] | Uint8Array | Buffer): string {
  const data = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes as string[], (c) => c.charCodeAt(0));
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    return Array.from(data, (b) => (b < 0x80 ? String.fromCharCode(b) : CP437_HIGH[b - 0x80])).join('');
  }
}

// Code page 437, bytes 0x80-0xFF
const CP437_HIGH =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ';
