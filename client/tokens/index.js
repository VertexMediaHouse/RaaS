// One source for colours, radius and type across web (CSS variables) and mobile (theme object).
export const colors = {
  ink: '#141414', // primary text, dark cards, sidebar
  inkSoft: '#66635E', // secondary text
  inkFaint: '#9B968E', // tertiary text, icons
  paper: '#FBF9F6', // warm cream app background
  surface: '#FFFFFF', // card surface
  line: '#EAE6DF', // hairline borders
  coral: '#F05232', // brand accent, primary CTAs, badges
  coralSoft: '#FDECE8',
  indigo: '#F05232', // mapped to coral for focus/actions
  indigoSoft: '#FDECE8',
  marigold: '#E39A0B',
  marigoldSoft: '#FEF4DE',
  success: '#138A5E',
  successSoft: '#E5F5EE',
  danger: '#D93829',
  dangerSoft: '#FDEBE9',
  // Lead stages, in pipeline order.
  stageNew: '#3B82F6',
  stageContacted: '#0EA5E9',
  stageQualified: '#D97706',
  stageWon: '#138A5E',
  stageLost: '#9B968E',
};
export const radius = { sm: 8, md: 12, lg: 16 };
export const font = { family: "'Instrument Sans', system-ui, -apple-system, sans-serif" };
