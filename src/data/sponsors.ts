export interface Sponsor {
  name: string;
  message: string;
  /** Must start with https:// */
  url: string;
}

/**
 * Who is shown in each advertising space. A space that is null takes no room.
 * - intro: on the opening screen, below the app name
 * - preview: below the poster, on tablets and computers. Phones need that room for the poster
 * - editor: in the settings, between the theme and the labels
 * - download: beside the message that the poster is ready
 */
export const SPONSORS = {
  intro: null,
  preview: null,
  editor: null,
  download: null,
} as Record<'intro' | 'preview' | 'editor' | 'download', Sponsor | null>;
