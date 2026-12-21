// First (title) slide helpers. Positions come from the slide design (src/shared/design.ts).
import type { SlideBox } from '../shared/apiTypes';

/** "LONGLIST / position / date": bold, right-aligned */
export const FIRST_SLIDE_FONT_PT = 18;

/** How a text block on the first or last slide looks (shared by the PPTX and the on-screen previews) */
export interface SlideTextStyle {
  sizePt: number;
  color: string; // hex without #
  bold: 'all' | 'first-line' | 'none';
  align: 'left' | 'right';
  valign: 'top' | 'middle';
  /** Inner margins in points: top, right, bottom, left */
  marginPt: [number, number, number, number];
}

/** "LONGLIST / position / date" (for previews; the PPTX sets the same directly) */
export const LONGLIST_TEXT_STYLE: SlideTextStyle = {
  sizePt: FIRST_SLIDE_FONT_PT,
  color: '000000',
  bold: 'all',
  align: 'right',
  valign: 'top',
  marginPt: [0, 0, 0, 0],
};

/** The team's names on the first slide, as they were in the original template image */
export const NAMES_TEXT_STYLE: SlideTextStyle = {
  sizePt: 17,
  color: 'FFD400',
  bold: 'none',
  align: 'left',
  valign: 'middle',
  marginPt: [3.6, 0, 3.6, 7.2],
};

/** The contact person on the last slide: name in bold, then phone and email */
export const CONTACT_TEXT_STYLE: SlideTextStyle = {
  sizePt: 16,
  color: '000000',
  bold: 'first-line',
  align: 'left',
  valign: 'middle',
  marginPt: [3.6, 7.2, 3.6, 7.2],
};

/** Lines of a names/contact text without trailing blank lines */
export function slideTextLines(text: string): string[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trimEnd());
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  return lines;
}

/** Fit a logo of the given pixel size into the design's logo spot, keeping its proportions */
export function defaultLogoPlacement(area: SlideBox, widthPx: number, heightPx: number): SlideBox {
  const aspect = widthPx / heightPx;
  let w = area.w;
  let h = w / aspect;
  if (h > area.h) {
    h = area.h;
    w = h * aspect;
  }
  return { x: area.x, y: area.y, w, h };
}

/** Finnish date format used on the slide, e.g. 24.11.2026 */
export function formatSlideDate(date: Date): string {
  return `${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear()}`;
}

/** The text block on the first slide */
export function firstSlideText(position: string, date: Date): string {
  return ['LONGLIST', position.trim(), formatSlideDate(date)].filter(Boolean).join('\n');
}

/**
 * A safe .pptx file name from what the owner typed: characters Windows doesn't allow in file
 * names are replaced, and ".pptx" is added if missing. Falls back to `fallback` when empty.
 */
export function deckFileName(typed: string, fallback: string): string {
  const base = (typed.trim() || fallback)
    .replace(/\.pptx$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 150);
  return `${base || 'Longlist'}.pptx`;
}
