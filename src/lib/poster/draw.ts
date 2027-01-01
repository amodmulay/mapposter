import { KIESEL_BODY, KIESEL_BODY_BOX, KIESEL_FACES } from '@/lib/kiesel';
import { canvasFont } from './fonts';
import type { PosterSpec, PosterText } from './layout';

function drawText(ctx: CanvasRenderingContext2D, text: PosterText) {
  const setFont = (size: number) => {
    ctx.font = canvasFont(text, size);
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(text.letterSpacing * size) / text.size}px`;
  };

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = text.color;

  let size = text.size;
  setFont(size);
  let width = ctx.measureText(text.text).width;
  if (width > text.maxWidth) {
    // Shrink long names so that they stay on the poster.
    size *= text.maxWidth / width;
    setFont(size);
    width = ctx.measureText(text.text).width;
  }
  // The browser also adds the spacing after the last letter. Leave it out, so that lines with different spacing share a centre.
  const trailing = 'letterSpacing' in ctx ? (text.letterSpacing * size) / text.size : 0;
  ctx.fillText(text.text, text.x + trailing / 2, text.y);
  if (text.underline) {
    const inked = width - trailing;
    ctx.fillRect(text.x - inked / 2, text.y + size * 0.45, inked, Math.max(1, size / 15));
  }
}

function drawKiesel(ctx: CanvasRenderingContext2D, kiesel: NonNullable<PosterSpec['kiesel']>) {
  const scale = kiesel.width / (KIESEL_BODY_BOX.right - KIESEL_BODY_BOX.left);
  ctx.save();
  ctx.translate(kiesel.x - KIESEL_BODY_BOX.left * scale, kiesel.y - KIESEL_BODY_BOX.top * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = kiesel.color;
  ctx.fill(new Path2D(KIESEL_BODY));
  ctx.fillStyle = kiesel.faceColor;
  ctx.strokeStyle = kiesel.faceColor;
  ctx.lineCap = 'round';
  for (const { path, lineWidth } of KIESEL_FACES.content) {
    if (lineWidth) {
      ctx.lineWidth = lineWidth;
      ctx.stroke(new Path2D(path));
    } else {
      ctx.fill(new Path2D(path));
    }
  }
  ctx.restore();
}

/**
 * Draws everything except the map: background, border, overlay gradient, mascot and labels.
 * The preview and the export both use this. The map area is left transparent.
 */
export function drawPosterFrame(ctx: CanvasRenderingContext2D, spec: PosterSpec) {
  ctx.save();
  ctx.fillStyle = spec.background;
  ctx.beginPath();
  ctx.rect(0, 0, spec.width, spec.height);
  ctx.rect(spec.map.x, spec.map.y, spec.map.width, spec.map.height);
  ctx.fill('evenodd');

  if (spec.border) {
    const { rect, width, color } = spec.border;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.strokeRect(rect.x + width / 2, rect.y + width / 2, rect.width - width, rect.height - width);
  }
  if (spec.gradient) {
    const { x, y, width, height } = spec.gradient;
    const gradient = ctx.createLinearGradient(0, y, 0, y + height);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, 'rgba(0,0,0,0.8)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, width, height);
  }
  if (spec.kiesel) drawKiesel(ctx, spec.kiesel);
  spec.texts.forEach((text) => drawText(ctx, text));
  ctx.restore();
}
