import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme';

/** Tracés au trait (24 × 24), dessinés pour Carl : identiques sur iOS, Android et web. */
const glyphs = {
  home: ['M4 11.5 12 5l8 6.5', 'M6.5 10v9h11v-9', 'M10 19v-5h4v5'],
  learn: ['M4 6.5c2.5-1 5-1 8 .8 3-1.8 5.5-1.8 8-.8V18c-2.5-1-5-1-8 .8-3-1.8-5.5-1.8-8-.8Z', 'M12 7.3v11.5'],
  review: ['M19 12a7 7 0 1 1-2.05-4.95', 'M19 4.5V8h-3.5'],
  import: ['M12 4v11', 'm7.5 10.5 4.5 4.5 4.5-4.5', 'M5 19.5h14'],
  add: ['M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Z', 'M12 8.5v7', 'M8.5 12h7'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  check: ['M5 12.5 10 17l9-10'],
  cross: ['M7 7l10 10', 'M17 7 7 17'],
  eye: ['M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z'],
  chevronRight: ['m9.5 6 6 6-6 6'],
  pencil: ['M14.5 5.5l4 4', 'M4.5 19.5l1-4.5 10-10 3.5 3.5-10 10Z'],
  flag: ['M6 20.5V4', 'M6 4.5h11l-2.5 4 2.5 4H6'],
  lock: [
    'M7 11h10a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 17 20H7a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 7 11Z',
    'M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    'M12 14.5v2',
  ],
  unlock: [
    'M7 11h10a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 17 20H7a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 7 11Z',
    'M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2',
    'M12 14.5v2',
  ],
  focus: ['M12 2.5v4', 'M12 17.5v4', 'M2.5 12h4', 'M17.5 12h4'],
  gear: [
    'M12 3v2.5',
    'M12 18.5V21',
    'M3 12h2.5',
    'M18.5 12H21',
    'M5.6 5.6l1.8 1.8',
    'M16.6 16.6l1.8 1.8',
    'M5.6 18.4l1.8-1.8',
    'M16.6 7.4l1.8-1.8',
  ],
} as const;

/** Icônes avec un cercle en plus des tracés. */
const circles: Partial<Record<IconName, { cx: number; cy: number; r: number }>> = {
  eye: { cx: 12, cy: 12, r: 2.6 },
  gear: { cx: 12, cy: 12, r: 3 },
  focus: { cx: 12, cy: 12, r: 4.5 },
};

export type IconName = keyof typeof glyphs;

export interface IconProps {
  name: IconName;
  size?: number;
  /** Couleur explicite ; par défaut, la couleur du texte du thème. */
  color?: string;
  strokeWidth?: number;
}

/** Icône décorative : le libellé accessible est porté par le contrôle parent. */
export function Icon({ name, size = 24, color, strokeWidth = 2 }: IconProps) {
  const { colors } = useTheme();
  const stroke = color ?? colors.text;
  const circle = circles[name];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {glyphs[name].map((d) => (
        <Path key={d} d={d} />
      ))}
      {circle ? <Circle cx={circle.cx} cy={circle.cy} r={circle.r} /> : null}
    </Svg>
  );
}
