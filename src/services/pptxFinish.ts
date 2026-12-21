// Final touches to the generated PPTX that PptxGenJS can't express, so the deck comes out exactly
// as the old PowerPoint macro (FormatEducationBoxes + ApplyTemplate) used to leave it:
// - the company theme ("Suorahakutoimisto Yellow": Calibri, black/white with yellow accents),
//   taken from a deck the macro had processed;
// - Arial as the font of the education column's degree bullets;
// - a hidden "LL2PP" document property, so the LL2PP PowerPoint add-in (public/addin) recognises
//   the deck when it opens and lets PowerPoint shrink overflowing text to fit, which only
//   PowerPoint itself can work out.
import JSZip from 'jszip';
import themeXml from '../assets/pptx-theme.xml?raw';

const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

// Degree bullets are the only bullets indented 13.5pt (171450 EMU); work history uses 27pt
const DEGREE_BULLET = '<a:pPr marL="171450" indent="-171450"><a:buSzPct val="100000"/>';
const DEGREE_BULLET_ARIAL = '<a:pPr marL="171450" indent="-171450"><a:buFont typeface="Arial"/>';

// The add-in formats decks whose "LL2PP" property is "format" and then sets it to "formatted".
// The name and value must match public/addin/LL2PPFormat.bas.
const CUSTOM_PROPERTIES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="LL2PP"><vt:lpwstr>format</vt:lpwstr></property></Properties>`;
const CUSTOM_PROPERTIES_REL =
  '<Relationship Id="rIdLL2PP" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties" Target="docProps/custom.xml"/>';
const CUSTOM_PROPERTIES_TYPE =
  '<Override PartName="/docProps/custom.xml" ContentType="application/vnd.openxmlformats-officedocument.custom-properties+xml"/>';

export async function finishDeck(pptx: ArrayBuffer): Promise<Blob> {
  const zip = await JSZip.loadAsync(pptx);

  zip.file('ppt/theme/theme1.xml', themeXml);

  const slides = Object.keys(zip.files).filter((path) => /^ppt\/slides\/slide\d+\.xml$/.test(path));
  for (const path of slides) {
    const xml = await zip.file(path)!.async('string');
    zip.file(path, xml.split(DEGREE_BULLET).join(DEGREE_BULLET_ARIAL));
  }

  await addMarker(zip);

  return zip.generateAsync({ type: 'blob', mimeType: PPTX_MIME, compression: 'DEFLATE' });
}

/** The hidden document property the PowerPoint add-in looks for */
async function addMarker(zip: JSZip): Promise<void> {
  const rels = await zip.file('_rels/.rels')!.async('string');
  const types = await zip.file('[Content_Types].xml')!.async('string');
  if (rels.includes('docProps/custom.xml')) return;
  zip.file('docProps/custom.xml', CUSTOM_PROPERTIES);
  zip.file('_rels/.rels', rels.replace('</Relationships>', `${CUSTOM_PROPERTIES_REL}</Relationships>`));
  zip.file('[Content_Types].xml', types.replace('</Types>', `${CUSTOM_PROPERTIES_TYPE}</Types>`));
}

/** Save a file in the browser */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
