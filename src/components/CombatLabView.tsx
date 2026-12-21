import { useMemo, useState } from 'react';
import { Play, ChevronDown, ChevronRight } from 'lucide-react';
import { ARMORS, BESTIARY, WEAPONS } from '../engine/catalog.ts';
import {
  WeaponMetrics,
  analyzeDefenseAsymmetry,
  analyzeWeaponCatalog,
  getDefaultPartyPreset,
  simulateGefechtsbogenEncounter,
} from '../engine/combat.ts';
import type { Threshold } from '../engine/dice.ts';

type WeaponClassFilter = 'All' | 'Melee' | 'Firearms' | 'Bows & Crossbows';
type SortKey = 'sustainedDpa' | 'priceOz' | 'pOneShotKo' | 'dpaPerOz';

const THRESHOLDS: Threshold[] = [1, 2, 3, 4, 5];

function matchesWeaponClass(w: WeaponMetrics, filter: WeaponClassFilter): boolean {
  if (filter === 'All') return true;
  if (filter === 'Melee') return !w.weapon.isRanged;
  const isBowOrCrossbow = w.weapon.category === 'Bögen' || w.weapon.category === 'Armbrüste';
  if (filter === 'Bows & Crossbows') return isBowOrCrossbow;
  return w.weapon.isRanged && !isBowOrCrossbow;
}

export function CombatLabView() {
  // Section A: Weapon Efficiency Frontier controls
  const [classFilter, setClassFilter] = useState<WeaponClassFilter>('All');
  const [attackPool, setAttackPool] = useState<number>(8);
  const [targetPAbw, setTargetPAbw] = useState<number>(1);
  const [aufwertung, setAufwertung] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortKey>('sustainedDpa');
  const [hoveredWeaponId, setHoveredWeaponId] = useState<string | null>(null);

  // Section C: Gefechtsbogen Encounter Simulator controls
  const [enemyId, setEnemyId] = useState<string>('feuerdrache');
  const [enemyCount, setEnemyCount] = useState<number>(1);
  const [partyGrad, setPartyGrad] = useState<3 | 4 | 5 | 7>(5);
  const [pcWeaponId, setPcWeaponId] = useState<string>('repetiergewehr');
  const [pcArmorId, setPcArmorId] = useState<string>('mittel-schild');
  const [pcAufwertung, setPcAufwertung] = useState<number>(1);
  const [simRunId, setSimRunId] = useState<number>(1);
  const [logExpanded, setLogExpanded] = useState<boolean>(false);

  const allWeapons = useMemo(
    () => analyzeWeaponCatalog({ pool: attackPool, targetPAbw, aufwertung }),
    [attackPool, targetPAbw, aufwertung]
  );

  const filteredWeapons = useMemo(() => {
    const list = allWeapons.filter((w) => matchesWeaponClass(w, classFilter));
    return [...list].sort((a, b) => {
      if (sortBy === 'priceOz') return a.weapon.priceOz - b.weapon.priceOz;
      return b[sortBy] - a[sortBy];
    });
  }, [allWeapons, classFilter, sortBy]);

  const scatterWeapons = useMemo(
    () => filteredWeapons.filter((w) => w.weapon.priceOz > 0),
    [filteredWeapons]
  );

  const maxDpa = useMemo(
    () => Math.max(2.5, Math.ceil(Math.max(...scatterWeapons.map((w) => w.sustainedDpa), 1) * 2) / 2),
    [scatterWeapons]
  );

  const paretoCurve = useMemo(() => {
    const pts = scatterWeapons
      .filter((w) => w.isParetoOptimal)
      .sort((a, b) => a.weapon.priceOz - b.weapon.priceOz);
    return pts;
  }, [scatterWeapons]);

  // Section B: Passive vs Active Defense
  const defenseRows = useMemo(
    () => analyzeDefenseAsymmetry({ attackerPool: attackPool, defenderPool: 6, weaponS: 3, weaponB: 2 }),
    [attackPool]
  );

  const defenseSeries = useMemo(() => {
    const ids = ['none', 'leicht', 'mittel', 'mittel-schild', 'schwer-schild'];
    const labels: Record<string, string> = {
      none: 'Unarmored (Active 6d10)',
      leicht: 'Leichte Rüst. (P.Abw 1)',
      mittel: 'Mittlere Rüst. (P.Abw 2)',
      'mittel-schild': 'Mittel + Schild (P.Abw 3)',
      'schwer-schild': 'Schwer + Schild (P.Abw 4)',
    };
    const colors: Record<string, string> = {
      none: '#DC2626',
      leicht: '#D97706',
      mittel: '#2563EB',
      'mittel-schild': '#059669',
      'schwer-schild': '#0F172A',
    };
    return ids.map((id) => ({
      id,
      label: labels[id],
      color: colors[id],
      isActiveLine: id === 'none',
      points: THRESHOLDS.map((t) => {
        const row = defenseRows.find((r) => r.armorId === id && r.attackThreshold === t)!;
        return {
          t,
          dmg: id === 'none' ? row.activeIncomingDmg : row.passiveIncomingDmg,
          row,
        };
      }),
    }));
  }, [defenseRows]);

  const maxDefDmg = useMemo(() => {
    let m = 8;
    for (const s of defenseSeries) {
      for (const p of s.points) m = Math.max(m, p.dmg);
    }
    return Math.ceil(m);
  }, [defenseSeries]);

  // Section C: Live Gefechtsbogen Simulation
  const simResult = useMemo(() => {
    const baseParty = getDefaultPartyPreset(partyGrad);
    const party = {
      ...baseParty,
      pcWeaponId,
      pcArmorId,
      pcAufwertung,
    };
    return simulateGefechtsbogenEncounter({
      enemyId,
      enemyCount,
      party,
      trials: 400,
      seed: 55000 + simRunId * 131 + enemyCount * 17 + partyGrad * 7,
    });
  }, [enemyId, enemyCount, partyGrad, pcWeaponId, pcArmorId, pcAufwertung, simRunId]);

  const hoveredWeapon = useMemo(
    () => scatterWeapons.find((w) => w.weapon.id === hoveredWeaponId) ?? null,
    [scatterWeapons, hoveredWeaponId]
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          Combat Balance, Gear Frontier &amp; Gefechtsbogen Simulator
        </h1>
        <p className="mt-1 text-sm text-[#475569] max-w-3xl">
          Pareto dominance across all 41 rulebook weapons, Passive Armor vs Active Dodge asymmetry, and a discrete-event
          20-field <span className="font-mono text-[#0F172A]">Gefechtsbogen</span> Monte Carlo simulator (pp. 41–55, 101–109, 121–135).
        </p>
      </div>

      {/* SECTION A: Weapon Efficiency Frontier */}
      <section className="bg-white border border-slate-200">
        <div className="p-5 border-b border-slate-200 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              A. Weapon Efficiency Frontier (Log Price vs Sustained DPA)
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Sustained DPA accounts for optimal threshold <span className="font-mono">T*</span> and reload Akp cycle (p. 48).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center border border-slate-200 divide-x divide-slate-200 bg-[#F8FAFC]">
              {(['All', 'Melee', 'Firearms', 'Bows & Crossbows'] as WeaponClassFilter[]).map((cls) => (
                <button
                  key={cls}
                  type="button"
                  aria-pressed={classFilter === cls}
                  onClick={() => setClassFilter(cls)}
                  className={`px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    classFilter === cls
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Combat Parameter Strip */}
        <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-slate-200 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="combat-pool" className="font-medium text-[#0F172A]">
                Attack Pool
              </label>
              <span className="font-mono font-semibold text-[#0F172A] tabular-nums">{attackPool}d10</span>
            </div>
            <input
              id="combat-pool"
              type="range"
              min={4}
              max={14}
              value={attackPool}
              onChange={(e) => setAttackPool(Number(e.target.value))}
              className="w-full accent-[#2563EB] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="combat-pabw" className="font-medium text-[#0F172A]">
                Target P.Abw
              </label>
              <span className="font-mono font-semibold text-[#0F172A] tabular-nums">{targetPAbw}</span>
            </div>
            <input
              id="combat-pabw"
              type="range"
              min={0}
              max={4}
              value={targetPAbw}
              onChange={(e) => setTargetPAbw(Number(e.target.value))}
              className="w-full accent-[#2563EB] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="combat-auf" className="font-medium text-[#0F172A]">
                Aufwertung
              </label>
              <span className="font-mono font-semibold text-[#2563EB] tabular-nums">{aufwertung}</span>
            </div>
            <input
              id="combat-auf"
              type="range"
              min={0}
              max={4}
              value={aufwertung}
              onChange={(e) => setAufwertung(Number(e.target.value))}
              className="w-full accent-[#2563EB] cursor-pointer"
            />
          </div>
        </div>

        {/* Scatter SVG + Hover Readout */}
        <div className="p-5 border-b border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
            <div className="flex items-center gap-4 font-mono">
              <span className="inline-flex items-center gap-1.5 text-[#2563EB]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] inline-block" /> Pareto Frontier
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#DC2626]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] inline-block" /> Strictly Dominated
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#64748B] inline-block" /> Sub-frontier
              </span>
            </div>
            <div className="font-mono text-[#0F172A] tabular-nums">
              {hoveredWeapon ? (
                <span>
                  <strong>{hoveredWeapon.weapon.name}</strong> ({hoveredWeapon.weapon.s}/{hoveredWeapon.weapon.b}) ·{' '}
                  {hoveredWeapon.weapon.priceOz} oz · {hoveredWeapon.sustainedDpa.toFixed(2)} DPA ·{' '}
                  {(hoveredWeapon.pOneShotKo * 100).toFixed(0)}% 1-Shot KO
                </span>
              ) : (
                <span className="text-[#475569]">Hover any weapon point to inspect exact metrics</span>
              )}
            </div>
          </div>

          <svg viewBox="0 0 820 265" className="w-full h-auto block" role="img" aria-label="Weapon price versus sustained DPA scatter plot">
            {/* Y grid */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const v = f * maxDpa;
              const y = 220 - f * 190;
              return (
                <g key={f}>
                  <line x1={58} y1={y} x2={796} y2={y} stroke="#E2E8F0" strokeWidth={1} />
                  <text x={50} y={y + 4} textAnchor="end" fontSize={10} className="font-mono fill-[#475569]">
                    {v.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Log X ticks */}
            {[1, 2.5, 5, 10, 25, 50, 100, 250].map((oz) => {
              const x = 58 + (Math.log10(oz) / Math.log10(300)) * (796 - 58);
              return (
                <g key={oz}>
                  <line x1={x} y1={30} x2={x} y2={220} stroke="#F1F5F9" strokeWidth={1} />
                  <text x={x} y={238} textAnchor="middle" fontSize={10} className="font-mono fill-[#475569]">
                    {oz} oz
                  </text>
                </g>
              );
            })}

            {/* Pareto Frontier Polyline */}
            {paretoCurve.length >= 2 && (
              <polyline
                fill="none"
                stroke="#2563EB"
                strokeWidth={1.5}
                strokeDasharray="4,3"
                opacity={0.75}
                points={paretoCurve
                  .map((w) => {
                    const x = 58 + (Math.log10(Math.max(1, w.weapon.priceOz)) / Math.log10(300)) * (796 - 58);
                    const y = 220 - (w.sustainedDpa / maxDpa) * 190;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />
            )}

            {/* Weapon points */}
            {scatterWeapons.map((w) => {
              const x = 58 + (Math.log10(Math.max(1, w.weapon.priceOz)) / Math.log10(300)) * (796 - 58);
              const y = 220 - (w.sustainedDpa / maxDpa) * 190;
              const fill = w.isParetoOptimal ? '#2563EB' : w.dominatedBy ? '#DC2626' : '#64748B';
              const isHover = hoveredWeaponId === w.weapon.id;
              const shouldLabel =
                isHover ||
                ['streitaxt', 'grossschwert', 'repetiergewehr', 'panzerbuechse', 'stabaxt', 'flegel', 'speer-2h', 'kampfgewehr'].includes(
                  w.weapon.id
                );
              return (
                <g
                  key={w.weapon.id}
                  onMouseEnter={() => setHoveredWeaponId(w.weapon.id)}
                  onMouseLeave={() => setHoveredWeaponId(null)}
                  className="cursor-pointer"
                >
                  <circle cx={x} cy={y} r={isHover ? 6 : 4.2} fill={fill} opacity={isHover ? 1 : 0.88} />
                  {shouldLabel && (
                    <text
                      x={x + 6}
                      y={y - 5}
                      fontSize={9.5}
                      className="font-mono fill-[#0F172A]"
                    >
                      {w.weapon.name}
                    </text>
                  )}
                </g>
              );
            })}

            <line x1={58} y1={220} x2={796} y2={220} stroke="#94A3B8" strokeWidth={1} />
            <text x={427} y={258} textAnchor="middle" fontSize={10} className="font-mono fill-[#475569]">
              Price in Silver Ounces (oz, log10 scale)
            </text>
          </svg>
        </div>

        {/* Sortable Weapon Matrix Table */}
        <div className="px-5 py-3 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono text-[#475569] tabular-nums">
            Showing {filteredWeapons.length} weapons
          </span>
          <div className="flex items-center gap-2">
            <label htmlFor="weapon-sort" className="text-[#475569] font-medium">
              Sort by
            </label>
            <select
              id="weapon-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="border border-slate-200 bg-white px-2 py-1 text-xs text-[#0F172A]"
            >
              <option value="sustainedDpa">Sustained DPA (desc)</option>
              <option value="pOneShotKo">1-Shot KO % (desc)</option>
              <option value="dpaPerOz">DPA / Silver oz (desc)</option>
              <option value="priceOz">Price oz (asc)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-white border-b border-slate-200 text-[#475569] font-mono">
              <tr>
                <th className="py-2.5 px-4 font-medium">Weapon</th>
                <th className="py-2.5 px-3 font-medium">Code</th>
                <th className="py-2.5 px-3 font-medium text-right">Price</th>
                <th className="py-2.5 px-3 font-medium text-right">Opt T*</th>
                <th className="py-2.5 px-3 font-medium text-right">Sust. DPA</th>
                <th className="py-2.5 px-3 font-medium text-right">1-Shot KO</th>
                <th className="py-2.5 px-3 font-medium text-right">Net 1/2/3</th>
                <th className="py-2.5 px-4 font-medium">Frontier Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {filteredWeapons.map((w) => (
                <tr key={w.weapon.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-2 px-4 font-sans font-medium text-[#0F172A] whitespace-nowrap">
                    {w.weapon.name}
                    <span className="ml-1.5 font-mono text-[10px] text-[#475569]">p.{w.weapon.page}</span>
                  </td>
                  <td className="py-2 px-3 text-[#0F172A]">
                    {w.weapon.s}/{w.weapon.b}
                  </td>
                  <td className="py-2 px-3 text-right text-[#475569]">{w.weapon.priceOz.toFixed(1)} oz</td>
                  <td className="py-2 px-3 text-right text-[#475569]">T={w.bestThreshold}</td>
                  <td className="py-2 px-3 text-right font-semibold text-[#0F172A]">
                    {w.sustainedDpa.toFixed(2)}
                  </td>
                  <td
                    className={`py-2 px-3 text-right ${
                      w.pOneShotKo >= 0.4 ? 'text-[#DC2626] font-semibold' : 'text-[#475569]'
                    }`}
                  >
                    {(w.pOneShotKo * 100).toFixed(1)}%
                  </td>
                  <td className="py-2 px-3 text-right text-[#475569]">
                    {w.dmgAtNet[0]}/{w.dmgAtNet[1]}/{w.dmgAtNet[2]}
                  </td>
                  <td className="py-2 px-4 whitespace-nowrap">
                    {w.isParetoOptimal ? (
                      <span className="text-[#2563EB] font-semibold">Pareto Optimal</span>
                    ) : w.dominatedBy ? (
                      <span className="text-[#DC2626]">Dominated by {w.dominatedBy}</span>
                    ) : (
                      <span className="text-[#475569]">Sub-frontier</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION B: Passive Armor vs Active Defense Asymmetry */}
      <section className="bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              B. Passive Armor Floor vs Active Dodge Asymmetry ({attackPool}d10 Rifle 3/2)
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Active defense is capped at <span className="font-mono">T_def ≤ T_atk</span> and drains Exhaustion/Akp; Passive P.Abw is free and applies to every attack (pp. 44–52).
            </p>
          </div>
          <div className="flex flex-wrap gap-3 font-mono text-[11px]">
            {defenseSeries.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5" style={{ color: s.color }}>
                <span
                  className="w-3 h-0.5 inline-block"
                  style={{
                    backgroundColor: s.color,
                    borderTop: s.isActiveLine ? '1px dashed #DC2626' : undefined,
                  }}
                />
                {s.label}
              </span>
            ))}
          </div>
        </div>

        <svg viewBox="0 0 820 230" className="w-full h-auto block" role="img" aria-label="Passive armor versus active dodge incoming damage chart">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const v = f * maxDefDmg;
            const y = 190 - f * 165;
            return (
              <g key={f}>
                <line x1={52} y1={y} x2={796} y2={y} stroke="#E2E8F0" strokeWidth={1} />
                <text x={44} y={y + 4} textAnchor="end" fontSize={10} className="font-mono fill-[#475569]">
                  {v.toFixed(1)}
                </text>
              </g>
            );
          })}

          {defenseSeries.map((s) => (
            <g key={s.id}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth={s.isActiveLine ? 2.5 : 2}
                strokeDasharray={s.isActiveLine ? '6,4' : undefined}
                points={s.points
                  .map((p, idx) => {
                    const x = 90 + (idx / 4) * (760 - 90);
                    const y = 190 - (p.dmg / maxDefDmg) * 165;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ')}
              />
              {s.points.map((p, idx) => {
                const x = 90 + (idx / 4) * (760 - 90);
                const y = 190 - (p.dmg / maxDefDmg) * 165;
                return <circle key={p.t} cx={x} cy={y} r={3.5} fill={s.color} />;
              })}
            </g>
          ))}

          {THRESHOLDS.map((t, idx) => {
            const x = 90 + (idx / 4) * (760 - 90);
            return (
              <text key={t} x={x} y={210} textAnchor="middle" fontSize={10} className="font-mono fill-[#475569]">
                T_atk = {t} ({t} Akp)
              </text>
            );
          })}
          <line x1={52} y1={190} x2={796} y2={190} stroke="#94A3B8" strokeWidth={1} />
        </svg>

        <div className="overflow-x-auto border-t border-slate-200 pt-3">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-[#475569]">
                <th className="py-2 pr-4 font-sans font-medium">Loadout @ T_atk = 2</th>
                <th className="py-2 px-3 font-medium text-right">P.Abw</th>
                <th className="py-2 px-3 font-medium text-right">Ersch.+</th>
                <th className="py-2 px-3 font-medium text-right">Passive Dmg</th>
                <th className="py-2 px-3 font-medium text-right">Active Dmg</th>
                <th className="py-2 px-3 font-medium text-right">Active Exhaustion</th>
                <th className="py-2 pl-3 font-medium text-right">Dodges to MV=10</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {defenseRows
                .filter((r) => r.attackThreshold === 2)
                .map((r) => (
                  <tr key={r.armorId}>
                    <td className="py-2 pr-4 font-sans font-medium text-[#0F172A]">{r.armorName}</td>
                    <td className="py-2 px-3 text-right">{r.pAbw}</td>
                    <td className="py-2 px-3 text-right">+{r.erschPlus}</td>
                    <td className="py-2 px-3 text-right font-semibold text-[#059669]">
                      {r.passiveIncomingDmg.toFixed(2)}
                    </td>
                    <td className="py-2 px-3 text-right text-[#0F172A]">{r.activeIncomingDmg.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right text-[#DC2626]">{r.exhaustionIfPaidWithExhaustion} Es</td>
                    <td className="py-2 pl-3 text-right text-[#475569]">{r.defensesToExhaustion}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION C: Live Gefechtsbogen Encounter Simulator */}
      <section className="bg-white border border-slate-200">
        <div className="p-5 border-b border-slate-200 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              C. Live Gefechtsbogen Encounter Simulator (400 Monte Carlo Trials)
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              Simulates 20-field action-point initiative queues, active/passive defense, bleed-out, and Bestiary size/immunity rules.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSimRunId((n) => n + 1)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium cursor-pointer shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            Run 400 Trials
          </button>
        </div>

        {/* Simulator Controls */}
        <div className="p-5 bg-[#F8FAFC] border-b border-slate-200 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <label htmlFor="sim-enemy" className="block text-xs font-medium text-[#0F172A] mb-1">
              Bestiary Enemy (pp. 122–135)
            </label>
            <select
              id="sim-enemy"
              value={enemyId}
              onChange={(e) => setEnemyId(e.target.value)}
              className="w-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
            >
              {BESTIARY.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} (Grad {b.grad} · KV {b.kv} · P.Abw {b.pAbw})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-1">
            <label htmlFor="sim-count" className="block text-xs font-medium text-[#0F172A] mb-1">
              Count
            </label>
            <select
              id="sim-count"
              value={enemyCount}
              onChange={(e) => setEnemyCount(Number(e.target.value))}
              className="w-full border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono text-[#0F172A]"
            >
              {[1, 2, 3, 4, 5, 6].map((c) => (
                <option key={c} value={c}>
                  {c}×
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <span className="block text-xs font-medium text-[#0F172A] mb-1">4-PC Party Grad</span>
            <div className="grid grid-cols-4 border border-slate-200 divide-x divide-slate-200 bg-white">
              {([3, 4, 5, 7] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={partyGrad === g}
                  onClick={() => setPartyGrad(g)}
                  className={`py-1.5 font-mono text-xs cursor-pointer ${
                    partyGrad === g ? 'bg-[#0F172A] text-white' : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  G{g}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="sim-weapon" className="block text-xs font-medium text-[#0F172A] mb-1">
              PC Weapon
            </label>
            <select
              id="sim-weapon"
              value={pcWeaponId}
              onChange={(e) => setPcWeaponId(e.target.value)}
              className="w-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
            >
              {WEAPONS.filter((w) => w.priceOz > 0).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.s}/{w.b})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="sim-armor" className="block text-xs font-medium text-[#0F172A] mb-1">
              PC Armor / Aufw.
            </label>
            <div className="flex gap-1.5">
              <select
                id="sim-armor"
                value={pcArmorId}
                onChange={(e) => setPcArmorId(e.target.value)}
                className="flex-1 min-w-0 border border-slate-200 bg-white px-2 py-1.5 text-xs text-[#0F172A]"
              >
                {ARMORS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} (P{a.pAbw})
                  </option>
                ))}
              </select>
              <select
                aria-label="PC Aufwertung"
                value={pcAufwertung}
                onChange={(e) => setPcAufwertung(Number(e.target.value))}
                className="w-14 shrink-0 border border-slate-200 bg-white px-1.5 py-1.5 text-xs font-mono text-[#0F172A]"
              >
                {[0, 1, 2, 3, 4].map((a) => (
                  <option key={a} value={a}>
                    A{a}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Simulation KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-slate-200 border-b border-slate-200">
          <div className="bg-white p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#475569]">Party Win Rate</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#059669] tabular-nums">
              {(simResult.partyWinRate * 100).toFixed(1)}%
            </div>
          </div>
          <div className="bg-white p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#475569]">TPK Rate</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#DC2626] tabular-nums">
              {(simResult.tpkRate * 100).toFixed(1)}%
            </div>
          </div>
          <div className="bg-white p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#475569]">1st-Turn KO Rate</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#D97706] tabular-nums">
              {(simResult.firstTurnKoRate * 100).toFixed(1)}%
            </div>
          </div>
          <div className="bg-white p-4">
            <div className="text-[11px] uppercase tracking-wider text-[#475569]">Avg Duration</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
              {simResult.avgCombatAkp.toFixed(1)} Akp ({simResult.avgCombatSeconds.toFixed(0)}s)
            </div>
          </div>
          <div className="bg-white p-4 col-span-2 sm:col-span-1">
            <div className="text-[11px] uppercase tracking-wider text-[#475569]">Avg PCs Downed</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#2563EB] tabular-nums">
              {simResult.avgPcDowned.toFixed(2)} / {simResult.party.partySize}
            </div>
          </div>
        </div>

        {/* Enemy notes & collapsible Gefechtsbogen trace */}
        <div className="p-5 space-y-3">
          <div className="text-xs text-[#475569]">
            <span className="font-mono font-semibold text-[#0F172A]">
              {simResult.enemy.name} (p.{simResult.enemy.page} · {simResult.enemy.schemaVersion}):
            </span>{' '}
            {simResult.enemy.notes}
          </div>

          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              aria-expanded={logExpanded}
              onClick={() => setLogExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-[#2563EB] hover:underline cursor-pointer"
            >
              {logExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              {logExpanded ? 'Hide' : 'Inspect'} Sample Gefechtsbogen Trial Trace ({simResult.sampleLog.length} events)
            </button>

            {logExpanded && (
              <pre className="mt-3 p-3.5 bg-[#F8FAFC] border border-slate-200 font-mono text-[11px] text-[#0F172A] overflow-x-auto leading-relaxed max-h-60 overflow-y-auto">
                {simResult.sampleLog.join('\n')}
              </pre>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
