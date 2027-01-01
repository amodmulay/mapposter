export type LngLat = [number, number];
export type ExportFormat = 'png' | 'jpeg' | 'pdf';
export type PinIcon = 'pin' | 'heart' | 'home';
export type PaddingId = 'default' | 'none' | 'small' | 'medium' | 'large';
export type ResolutionId = 'a4' | 'a3' | 'square';

export interface PosterLayout {
  id: string;
  name: string;
  description: string;
  /** Sizes are in poster units, see POSTER_WIDTH. */
  styles: {
    padding: number;
    borderWidth: number;
    labelPosition: 'bottom' | 'overlay';
  };
}

/** A null colour follows the theme. */
export interface PosterLabels {
  title: string;
  subtitle: string;
  showCoordinates: boolean;
  showPin: boolean;
  showKiesel: boolean;
  titleColor: string | null;
  subtitleColor: string | null;
  coordsColor: string | null;
  italic: boolean;
  underline: boolean;
  fontId: string;
  titleSize: number;
  subtitleSize: number;
  coordsSize: number;
  /** Letter spacing of each line, in poster units. */
  titleSpacing: number;
  subtitleSpacing: number;
  coordsSpacing: number;
}

export interface Resolution {
  id: ResolutionId;
  name: string;
  desc: string;
  /** Exported pixels, at about 300 dpi. */
  width: number;
  height: number;
  /** Physical page size used for PDF. */
  widthMm: number;
  heightMm: number;
}
