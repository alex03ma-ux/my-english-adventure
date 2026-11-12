export const theme = {
  colors: {
    navy: '#101D64', blue: '#1261D8', yellow: '#FFD43B',
    red: '#D30840', purple: '#7135C9', deepPurple: '#351269', white: '#FFFFFF',
    background: '#F7F7FF', muted: '#465577', border: '#D7E1F8',
    lavender: '#EEE7FF', green: '#318C25', cyan: '#007FA8',
  },
  fontSizes: { small: 16, body: 18, subtitle: 22, title: 48 },
  spacing: { xs: 6, sm: 10, md: 14, lg: 20, xl: 28, xxl: 40 },
  radii: { card: 22, button: 36 },
  layout: { twoZones: 900, phoneMax: 600, maxWidth: 1920 },
} as const;

export function getWelcomeLayout(width: number, fontScale: number, height = width * 0.7) {
  const pageWidth = Math.min(width, theme.layout.maxWidth);
  const wide = pageWidth / Math.max(1, fontScale) >= theme.layout.twoZones && width >= height;
  const phone = width < theme.layout.phoneMax;
  const gutter = phone ? 16 : pageWidth < 1100 ? 24 : 40;
  const cardColumns = (pageWidth - gutter * 2) / Math.max(1, fontScale) >= 880 ? 4 : 2;
  return { pageWidth, wide, phone, gutter, cardColumns };
}

export const welcomeArtwork = {
  desktop: { width: 1672, height: 941 },
  mobile: { width: 1024, height: 1536, topEnd: 0.40, landscapeStart: 0.56 },
} as const;
