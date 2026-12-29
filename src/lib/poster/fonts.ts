import { FONTS } from './options';
import type { PosterSpec, PosterText } from './layout';

/** Canvas cannot read CSS variables, so look up the real font family names. */
export function resolveFontFamily(text: Pick<PosterText, 'fontId' | 'fallback'>): string {
  const variable = FONTS.find((font) => font.id === text.fontId)?.cssVariable;
  const family = variable ? getComputedStyle(document.body).getPropertyValue(variable).trim() : '';
  return family ? `${family}, ${text.fallback}` : text.fallback;
}

export function canvasFont(text: PosterText, size = text.size): string {
  return `${text.italic ? 'italic ' : ''}${text.bold ? 'bold ' : ''}${size}px ${resolveFontFamily(text)}`;
}

/**
 * Browsers load web fonts only when used, and canvas text never waits for them.
 * Loads just the first family: next/font adds a local fallback such as Arial, which
 * rejects on devices that do not have it.
 */
export async function loadPosterFonts(spec: PosterSpec): Promise<void> {
  await Promise.all(
    spec.texts
      .filter((text) => text.fontId)
      .map((text) => {
        const [family] = resolveFontFamily(text).split(',');
        const style = `${text.italic ? 'italic ' : ''}${text.bold ? 'bold ' : ''}`;
        return document.fonts.load(`${style}20px ${family}`, text.text);
      }),
  );
}
