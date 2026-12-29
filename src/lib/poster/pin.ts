import type { PinIcon } from './types';

/** Pin size in poster units. The icons use a 24 x 24 box whose bottom centre marks the place. */
export const PIN_SIZE = 90;
const VIEW_BOX = 24;

interface PinShape {
  path: string;
  color: 'pin' | 'white';
}

const PIN_SHAPES: Record<PinIcon, PinShape[]> = {
  pin: [
    { path: 'M21 10c0 7-9 14-9 14s-9-7-9-14a9 9 0 0 1 18 0z', color: 'pin' },
    { path: 'M15 10a3 3 0 1 1-6 0a3 3 0 1 1 6 0z', color: 'white' },
  ],
  heart: [
    {
      path: 'M20.84 7.38a5.5 5.5 0 0 0-7.78 0L12 8.44l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 24l8.84-8.84a5.5 5.5 0 0 0 0-7.78z',
      color: 'pin',
    },
  ],
  home: [
    { path: 'M3 11l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', color: 'pin' },
    { path: 'M9 24V14h6v10z', color: 'white' },
  ],
};

export function createPinElement(icon: PinIcon, color: string): HTMLDivElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', `0 0 ${VIEW_BOX} ${VIEW_BOX}`);
  svg.setAttribute('width', String(PIN_SIZE));
  svg.setAttribute('height', String(PIN_SIZE));
  svg.style.display = 'block';
  for (const shape of PIN_SHAPES[icon]) {
    const path = document.createElementNS(namespace, 'path');
    path.setAttribute('d', shape.path);
    path.setAttribute('fill', shape.color === 'pin' ? color : '#ffffff');
    svg.appendChild(path);
  }
  const element = document.createElement('div');
  element.style.pointerEvents = 'none';
  element.appendChild(svg);
  return element;
}

export function drawPin(ctx: CanvasRenderingContext2D, x: number, y: number, icon: PinIcon, color: string) {
  ctx.save();
  ctx.translate(x - PIN_SIZE / 2, y - PIN_SIZE);
  ctx.scale(PIN_SIZE / VIEW_BOX, PIN_SIZE / VIEW_BOX);
  for (const shape of PIN_SHAPES[icon]) {
    ctx.fillStyle = shape.color === 'pin' ? color : '#ffffff';
    ctx.fill(new Path2D(shape.path));
  }
  ctx.restore();
}
