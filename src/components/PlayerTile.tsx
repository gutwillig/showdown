/**
 * PlayerTile - Reusable player card tile for draft interfaces
 * Shows player info with chart strip visualization
 */

import type { PitcherCard, HitterCard, Chart, OutcomeType } from '../data/types';
import { getTeamColors } from './Card';

const OUTS: OutcomeType[] = ['PU', 'SO', 'GB', 'FB'];
const ORDER: OutcomeType[] = ['PU', 'SO', 'GB', 'FB', 'BB', '1B', '1B+', '2B', '3B', 'HR'];

const fmt3 = (n: number) => n.toFixed(3).replace(/^0/, '');

/** 20-slot chart strip: shows a card's profile at a glance */
export function ChartStrip({ chart }: { chart: Chart }) {
  const segs = ORDER.flatMap(o => {
    const b = chart[o];
    return b ? [{ o, w: b[1] - b[0] + 1 }] : [];
  });
  return (
    <span className="chart-strip" aria-hidden="true">
      {segs.map(s => (
        <span key={s.o} className={`cs-seg cs-${s.o.replace('+', 'p')} ${OUTS.includes(s.o) ? 'cs-out' : ''}`} style={{ flexGrow: s.w }} />
      ))}
    </span>
  );
}

interface PlayerTileProps {
  card: PitcherCard | HitterCard;
  type: 'pitcher' | 'hitter';
  selected: boolean;
  slot?: string;
  disabled?: boolean;
  onClick: () => void;
  index: number;
  positionLabel?: string; // For showing assigned position
}

export function PlayerTile({
  card, type, selected, slot, disabled, onClick, index, positionLabel
}: PlayerTileProps) {
  const colors = getTeamColors(card.team);
  const isP = type === 'pitcher';
  const p = card as PitcherCard;
  const h = card as HitterCard;
  return (
    <button
      type="button"
      className={`tile ${selected ? 'is-selected' : ''} ${disabled ? 'is-disabled' : ''}`}
      onClick={onClick}
      aria-pressed={selected}
      disabled={disabled}
      style={{ '--team': colors.primary, '--team-2': colors.secondary, animationDelay: `${Math.min(index, 24) * 22}ms` } as React.CSSProperties}
    >
      <span className="tile-band">
        <span>{card.team}</span>
        <span>{isP ? `${p.throws}HP` : h.positions?.join('/') || 'DH'}</span>
      </span>
      <span className="tile-body">
        <span className="tile-cmd">
          <span className="tile-cmd-num">{isP ? p.control : h.onBase}</span>
          <span className="tile-cmd-label">{isP ? 'CTRL' : 'OB'}</span>
        </span>
        <span className="tile-name">{card.name}</span>
      </span>
      <ChartStrip chart={card.chart} />
      <span className="tile-stats">
        {isP ? (
          <>
            <span><b>{p.realStats.era.toFixed(2)}</b> ERA</span>
            <span><b>{Math.round(p.realStats.kPct * (p.realStats.kPct < 1 ? 100 : 1))}%</b> K</span>
            <span><b>{p.ip}</b> IP</span>
          </>
        ) : (
          <>
            <span><b>{fmt3(h.realStats.avg)}</b> AVG</span>
            <span><b>{fmt3(h.realStats.obp)}</b> OBP</span>
            <span><b>{h.realStats.hr}</b> HR</span>
          </>
        )}
      </span>
      {selected && <span className="tile-badge">{positionLabel || slot}</span>}
    </button>
  );
}
