/**
 * Draft Roster Component
 * Exhibition-style roster builder with position validation
 * Uses PlayerTile cards, tab-based interface (pitcher first), and dugout layout
 */

import { useState, useMemo } from 'react';
import { Search, Dices, ChevronUp, ChevronDown, X, ArrowRight } from 'lucide-react';
import { PlayerTile } from './PlayerTile';
import type { PitcherCard, HitterCard, CardsData } from '../data/types';
import type { Roster } from '../multiplayer/protocol';

interface DraftRosterProps {
  cards: CardsData;
  onSubmit: (roster: Roster) => void;
  onSurpriseMe: () => { pitcher: PitcherCard; lineup: HitterCard[] };
}

type FieldPosition = 'C' | '1B' | '2B' | 'SS' | '3B' | 'OF1' | 'OF2' | 'OF3' | 'DH';

const FIELD_POSITIONS: FieldPosition[] = ['C', '1B', '2B', 'SS', '3B', 'OF1', 'OF2', 'OF3', 'DH'];

// Map player positions to field slots they can fill
function getMatchingSlots(playerPositions: string[]): FieldPosition[] {
  const matchingSlots: FieldPosition[] = [];
  for (const pos of playerPositions) {
    // Outfielders (LF, CF, RF, OF) can fill any OF slot
    if (['LF', 'CF', 'RF', 'OF'].includes(pos)) {
      if (!matchingSlots.includes('OF1')) matchingSlots.push('OF1');
      if (!matchingSlots.includes('OF2')) matchingSlots.push('OF2');
      if (!matchingSlots.includes('OF3')) matchingSlots.push('OF3');
    } else if (['1B', '2B', '3B', 'SS', 'C'].includes(pos)) {
      if (!matchingSlots.includes(pos as FieldPosition)) matchingSlots.push(pos as FieldPosition);
    }
  }
  // Everyone can play DH as fallback
  if (!matchingSlots.includes('DH')) matchingSlots.push('DH');
  return matchingSlots;
}

// Get display label for position
function getPositionLabel(pos: FieldPosition): string {
  if (pos.startsWith('OF')) return 'OF';
  return pos;
}

type PositionFilter = 'ALL' | 'C' | '1B' | '2B' | 'SS' | '3B' | 'OF' | 'DH';
const POSITION_FILTERS: { value: PositionFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'C', label: 'C' },
  { value: '1B', label: '1B' },
  { value: '2B', label: '2B' },
  { value: 'SS', label: 'SS' },
  { value: '3B', label: '3B' },
  { value: 'OF', label: 'OF' },
  { value: 'DH', label: 'DH' },
];

// Check if hitter matches position filter
function matchesPositionFilter(hitter: HitterCard, filter: PositionFilter): boolean {
  if (filter === 'ALL') return true;
  const positions = hitter.positions && hitter.positions.length > 0 ? hitter.positions : ['DH'];
  if (filter === 'OF') {
    return positions.some(p => ['LF', 'CF', 'RF', 'OF'].includes(p));
  }
  return positions.includes(filter);
}

export function DraftRoster({ cards, onSubmit, onSurpriseMe }: DraftRosterProps) {
  const [selectedPitcher, setSelectedPitcher] = useState<PitcherCard | null>(null);
  const [selectedHitters, setSelectedHitters] = useState<{ hitter: HitterCard; position: FieldPosition }[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [teamFilter, setTeamFilter] = useState<string>('');
  const [positionFilter, setPositionFilter] = useState<PositionFilter>('ALL');
  const [sortBy, setSortBy] = useState<'rating' | 'name' | 'power'>('rating');
  const [draftTab, setDraftTab] = useState<'pitcher' | 'hitters'>('pitcher');

  const teams = useMemo(() => {
    const teamSet = new Set<string>();
    cards.pitchers.forEach(p => teamSet.add(p.team));
    cards.hitters.forEach(h => teamSet.add(h.team));
    return Array.from(teamSet).sort();
  }, [cards]);

  // Track which positions are filled
  const filledPositions = useMemo(() => {
    return new Set(selectedHitters.map(h => h.position));
  }, [selectedHitters]);

  // Get available positions for a hitter
  const getAvailablePositions = (hitter: HitterCard): FieldPosition[] => {
    const playerPositions = hitter.positions && hitter.positions.length > 0
      ? hitter.positions
      : ['DH'];
    const matchingSlots = getMatchingSlots(playerPositions);
    return matchingSlots.filter(slot => !filledPositions.has(slot));
  };

  // Check if a hitter can be picked
  const canPickHitter = (hitter: HitterCard): boolean => {
    if (selectedHitters.find(h => h.hitter.id === hitter.id)) return false;
    return getAvailablePositions(hitter).length > 0;
  };

  // Find first available position for a hitter
  const findAvailablePosition = (hitter: HitterCard): FieldPosition | null => {
    const available = getAvailablePositions(hitter);
    return available.length > 0 ? available[0] : null;
  };

  const filteredPitchers = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return cards.pitchers
      .filter(p => p.name.toLowerCase().includes(q) && (!teamFilter || p.team === teamFilter))
      .sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name)
        : sortBy === 'power' ? b.realStats.kPct - a.realStats.kPct
        : b.control - a.control || a.realStats.era - b.realStats.era);
  }, [cards.pitchers, searchTerm, teamFilter, sortBy]);

  const filteredHitters = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return cards.hitters
      .filter(h =>
        h.name.toLowerCase().includes(q) &&
        (!teamFilter || h.team === teamFilter) &&
        matchesPositionFilter(h, positionFilter)
      )
      .sort((a, b) => sortBy === 'name' ? a.name.localeCompare(b.name)
        : sortBy === 'power' ? b.realStats.hr - a.realStats.hr
        : b.onBase - a.onBase || b.realStats.obp - a.realStats.obp);
  }, [cards.hitters, searchTerm, teamFilter, positionFilter, sortBy]);

  const handleSelectPitcher = (pitcher: PitcherCard) => {
    setSelectedPitcher(pitcher);
    if (selectedHitters.length < 9) setDraftTab('hitters');
  };

  const handleToggleHitter = (hitter: HitterCard) => {
    const existing = selectedHitters.find(h => h.hitter.id === hitter.id);
    if (existing) {
      // Remove hitter
      setSelectedHitters(selectedHitters.filter(h => h.hitter.id !== hitter.id));
    } else if (selectedHitters.length < 9) {
      // Add hitter with position
      const position = findAvailablePosition(hitter);
      if (position) {
        setSelectedHitters([...selectedHitters, { hitter, position }]);
      }
    }
  };

  const handleMoveHitter = (index: number, direction: 'up' | 'down') => {
    const next = [...selectedHitters];
    const swap = direction === 'up' ? index - 1 : index + 1;
    if (swap >= 0 && swap < next.length) {
      [next[index], next[swap]] = [next[swap], next[index]];
      setSelectedHitters(next);
    }
  };

  const handleRemoveHitter = (index: number) => {
    setSelectedHitters(selectedHitters.filter((_, i) => i !== index));
  };

  const handleSurpriseMe = () => {
    const randomRoster = onSurpriseMe();
    setSelectedPitcher(randomRoster.pitcher);

    // Assign positions to random lineup respecting position constraints
    const newSelectedHitters: { hitter: HitterCard; position: FieldPosition }[] = [];
    const usedPositions = new Set<FieldPosition>();

    for (const hitter of randomRoster.lineup) {
      const playerPositions = hitter.positions && hitter.positions.length > 0
        ? hitter.positions
        : ['DH'];
      const matchingSlots = getMatchingSlots(playerPositions);
      const availableSlot = matchingSlots.find(slot => !usedPositions.has(slot));

      if (availableSlot) {
        newSelectedHitters.push({ hitter, position: availableSlot });
        usedPositions.add(availableSlot);
      }
    }

    setSelectedHitters(newSelectedHitters);
    setDraftTab('hitters');
  };

  const handleSubmit = () => {
    if (!selectedPitcher || selectedHitters.length !== 9) return;
    const roster: Roster = {
      pitcher: selectedPitcher,
      lineup: selectedHitters.map(h => h.hitter)
    };
    onSubmit(roster);
  };

  const isRosterComplete = !!selectedPitcher && selectedHitters.length === 9;
  const list = draftTab === 'pitcher' ? filteredPitchers : filteredHitters;

  return (
    <div className="draft">
      <div className="draft-hero" style={{ padding: '1rem clamp(1rem, 3vw, 2rem) 0.5rem' }}>
        <div className="draft-title-row">
          <h1 style={{ fontSize: 'clamp(1.8rem, 4vw, 2.8rem)' }}>Build your roster</h1>
        </div>
      </div>

      <div className="draft-body">
        <section className="pool" aria-label="Player pool">
          <div className="pool-tabs" role="tablist">
            <button role="tab" aria-selected={draftTab === 'pitcher'} className={draftTab === 'pitcher' ? 'is-active' : ''} onClick={() => setDraftTab('pitcher')}>
              Starting pitcher <em>{selectedPitcher ? 1 : 0}/1</em>
            </button>
            <button role="tab" aria-selected={draftTab === 'hitters'} className={draftTab === 'hitters' ? 'is-active' : ''} onClick={() => setDraftTab('hitters')}>
              Lineup <em>{selectedHitters.length}/9</em>
            </button>
          </div>

          {draftTab === 'hitters' && (
            <div className="position-filters" style={{
              display: 'flex',
              gap: '0.35rem',
              marginBottom: '0.75rem',
              flexWrap: 'wrap'
            }}>
              {POSITION_FILTERS.map(f => {
                // Check if this position is already filled
                const isFilled = f.value !== 'ALL' && (
                  f.value === 'OF'
                    ? filledPositions.has('OF1') && filledPositions.has('OF2') && filledPositions.has('OF3')
                    : filledPositions.has(f.value as FieldPosition)
                );
                return (
                  <button
                    key={f.value}
                    onClick={() => setPositionFilter(f.value)}
                    style={{
                      padding: '0.4rem 0.75rem',
                      borderRadius: '6px',
                      border: 'none',
                      fontFamily: 'var(--font-display)',
                      fontSize: '0.85rem',
                      letterSpacing: '0.08em',
                      textTransform: 'uppercase',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      background: positionFilter === f.value
                        ? 'var(--clay)'
                        : isFilled
                          ? 'rgba(79, 122, 87, 0.3)'
                          : 'rgba(239,230,208,0.08)',
                      color: positionFilter === f.value
                        ? '#FBF4E6'
                        : isFilled
                          ? 'var(--text-secondary)'
                          : 'var(--cream)',
                      textDecoration: isFilled ? 'line-through' : 'none'
                    }}
                  >
                    {f.label}
                    {isFilled && ' ✓'}
                  </button>
                );
              })}
            </div>
          )}

          <div className="pool-filters">
            <label className="search">
              <Search size={16} aria-hidden="true" />
              <input type="search" placeholder="Search players" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} aria-label="Search players" />
            </label>
            <select value={teamFilter} onChange={e => setTeamFilter(e.target.value)} aria-label="Filter by team">
              <option value="">All teams</option>
              {teams.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={sortBy} onChange={e => setSortBy(e.target.value as typeof sortBy)} aria-label="Sort">
              <option value="rating">{draftTab === 'pitcher' ? 'Best control' : 'Best on-base'}</option>
              <option value="power">{draftTab === 'pitcher' ? 'Most strikeouts' : 'Most power'}</option>
              <option value="name">Name A–Z</option>
            </select>
            <button className="btn btn-secondary btn-surprise" onClick={handleSurpriseMe}>
              <Dices size={18} aria-hidden="true" /> Surprise me
            </button>
          </div>

          <div className="pool-grid" key={draftTab + teamFilter}>
            {list.length === 0 && <p className="pool-empty">No players match.</p>}
            {draftTab === 'pitcher'
              ? filteredPitchers.map((p, i) => (
                <PlayerTile
                  key={p.id}
                  index={i}
                  card={p}
                  type="pitcher"
                  selected={selectedPitcher?.id === p.id}
                  slot="SP"
                  onClick={() => handleSelectPitcher(p)}
                />
              ))
              : filteredHitters.map((h, i) => {
                const selectedEntry = selectedHitters.find(s => s.hitter.id === h.id);
                const isSelected = !!selectedEntry;
                const canPick = canPickHitter(h);
                const slotIndex = selectedHitters.findIndex(s => s.hitter.id === h.id);

                return (
                  <PlayerTile
                    key={h.id}
                    index={i}
                    card={h}
                    type="hitter"
                    selected={isSelected}
                    slot={isSelected ? `#${slotIndex + 1}` : undefined}
                    positionLabel={selectedEntry ? getPositionLabel(selectedEntry.position) : undefined}
                    disabled={!isSelected && !canPick}
                    onClick={() => handleToggleHitter(h)}
                  />
                );
              })}
          </div>
        </section>

        <aside className="dugout" aria-label="Your roster">
          <header className="dugout-head">
            <h2>Your Roster</h2>
            <span>{(selectedPitcher ? 1 : 0) + selectedHitters.length}/10 signed</span>
          </header>

          <button type="button" className={`sp-slot ${selectedPitcher ? 'is-filled' : ''}`} onClick={() => setDraftTab('pitcher')}>
            <span className="slot-label">SP</span>
            {selectedPitcher ? (
              <>
                <span className="slot-name">{selectedPitcher.name}</span>
                <span className="slot-meta">{selectedPitcher.team} · Control {selectedPitcher.control}</span>
              </>
            ) : (
              <span className="slot-empty">Pick a starting pitcher</span>
            )}
          </button>

          <ol className="order">
            {Array.from({ length: 9 }, (_, i) => {
              const entry = selectedHitters[i];
              const h = entry?.hitter;
              return (
                <li key={h?.id ?? `empty-${i}`} className={h ? 'is-filled' : ''}>
                  <span className="order-n">{i + 1}</span>
                  {h ? (
                    <>
                      <span className="order-name">
                        {h.name}
                        <small>{getPositionLabel(entry.position)} · {h.team}</small>
                      </span>
                      <span className="order-ob">{h.onBase}</span>
                      <span className="order-tools">
                        <button className="mini-btn" onClick={() => handleMoveHitter(i, 'up')} disabled={i === 0} aria-label={`Move ${h.name} up`}><ChevronUp size={14} /></button>
                        <button className="mini-btn" onClick={() => handleMoveHitter(i, 'down')} disabled={i === selectedHitters.length - 1} aria-label={`Move ${h.name} down`}><ChevronDown size={14} /></button>
                        <button className="mini-btn" onClick={() => handleRemoveHitter(i)} aria-label={`Remove ${h.name}`}><X size={14} /></button>
                      </span>
                    </>
                  ) : (
                    <span className="order-empty">Open slot</span>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Position status indicator */}
          <div className="position-status" style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.4rem',
            padding: '0.75rem 0',
            borderTop: '1px solid rgba(239,230,208,0.1)',
            marginTop: '0.5rem'
          }}>
            {FIELD_POSITIONS.map(pos => (
              <span
                key={pos}
                style={{
                  padding: '0.2rem 0.5rem',
                  borderRadius: '4px',
                  fontSize: '0.7rem',
                  fontFamily: 'var(--font-display)',
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  background: filledPositions.has(pos) ? 'var(--clay)' : 'rgba(239,230,208,0.1)',
                  color: filledPositions.has(pos) ? '#FBF4E6' : 'var(--text-secondary)',
                  transition: 'all 0.2s'
                }}
              >
                {getPositionLabel(pos)}
              </span>
            ))}
          </div>

          <button className="btn btn-primary dugout-cta" onClick={handleSubmit} disabled={!isRosterComplete}>
            {isRosterComplete
              ? <>Lock Roster <ArrowRight size={18} aria-hidden="true" /></>
              : `${!selectedPitcher ? 'Need a starter' : ''}${!selectedPitcher && selectedHitters.length < 9 ? ' · ' : ''}${selectedHitters.length < 9 ? `${9 - selectedHitters.length} more batter${9 - selectedHitters.length === 1 ? '' : 's'}` : ''}`}
          </button>
        </aside>
      </div>
    </div>
  );
}
