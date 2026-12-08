import { useId } from 'react';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';

import { useTheme, type TopicPattern } from '@/theme';

export interface TopicMarkProps {
  pattern: TopicPattern;
  size?: number;
  /** Encre du motif ; par défaut, la couleur du texte. */
  color?: string;
}

const TILE = 5;

function PatternTile({ pattern, color }: { pattern: TopicPattern; color: string }) {
  switch (pattern) {
    case 'hatch':
      return <Line x1={0} y1={0} x2={0} y2={TILE} stroke={color} strokeWidth={2.2} />;
    case 'crosshatch':
      return (
        <>
          <Line x1={0} y1={0} x2={0} y2={TILE} stroke={color} strokeWidth={1.4} />
          <Line x1={0} y1={0} x2={TILE} y2={0} stroke={color} strokeWidth={1.4} />
        </>
      );
    case 'dots':
      return <Circle cx={TILE / 2} cy={TILE / 2} r={1.3} fill={color} />;
    case 'stripes':
      return <Line x1={0} y1={TILE / 2} x2={TILE} y2={TILE / 2} stroke={color} strokeWidth={2} />;
    case 'grid':
      return <Rect x={0} y={0} width={TILE} height={TILE} fill="none" stroke={color} strokeWidth={1} />;
    default:
      return null;
  }
}

/**
 * Pastille d'un sujet : son motif (plein, hachuré, pointillé…) dans un carré cerné de 2 pt.
 * Décorative : le nom du sujet est toujours écrit à côté.
 */
export function TopicMark({ pattern, size = 16, color }: TopicMarkProps) {
  const { colors } = useTheme();
  const ink = color ?? colors.text;
  const patternId = `topic-${useId().replace(/:/g, '')}`;
  const fill = pattern === 'solid' ? ink : pattern === 'outline' ? 'none' : `url(#${patternId})`;

  return (
    <Svg width={size} height={size} aria-hidden>
      <Defs>
        <Pattern
          id={patternId}
          width={TILE}
          height={TILE}
          patternUnits="userSpaceOnUse"
          patternTransform={pattern === 'hatch' || pattern === 'crosshatch' ? 'rotate(45)' : undefined}
        >
          <PatternTile pattern={pattern} color={ink} />
        </Pattern>
      </Defs>
      <Rect x={1} y={1} width={size - 2} height={size - 2} fill={fill} stroke={ink} strokeWidth={2} />
    </Svg>
  );
}
