import { useRef, type KeyboardEvent } from 'react';
import type { Term } from '../../data/posts';
import { excerptFor } from './Editorial';

const lines = [
  { name: 'YAMANOTE RED LINE', color: '#e60012', width: 9 },
  { name: 'CHUO URBAN EXPRESS', color: '#ffffff', width: 8 },
  { name: 'SOBU SIGNAL LINE', color: '#ffe600', width: 7.5 },
];
const mapWidth = 860;
const stationPresets = [
  [],
  [[430, 275]],
  [
    [255, 340],
    [605, 215],
  ],
  [
    [190, 375],
    [435, 250],
    [675, 175],
  ],
];

export const padStation = (number: number) => String(number).padStart(2, '0');

export function metroLayout(terms: Term[]) {
  const count = terms.length;
  const split = Math.ceil(count / 2);
  const lineSize = Math.ceil(count / 3);
  const height = count <= 3 ? 560 : count <= 10 ? 575 : Math.max(580, 242 + (Math.ceil(count / 4) - 1) * 164);
  const stations = terms.map((term, index) => {
    let line = 0;
    let x: number;
    let y: number;
    let above: boolean;
    let hub: boolean;
    if (count <= 3) {
      [x, y] = stationPresets[count][index];
      above = index === 0 || (count === 3 && index === 1);
      hub = index === 0;
    } else if (count <= 10) {
      line = index < split ? 0 : 1;
      const column = line === 0 ? index : index - split;
      const lastColumn = (line === 0 ? split : count - split) - 1;
      const progress = column / lastColumn;
      x = Math.round(line === 0 ? 145 + progress * 570 : 150 + progress * 560);
      y =
        line === 0
          ? Math.round(215 - Math.sin(progress * Math.PI) * 72 + (column % 2 ? -14 : 12))
          : 455 - (column % 2) * 32;
      above = column % 2 === line;
      hub = index === 0;
    } else {
      line = Math.floor(index / lineSize);
      const row = Math.floor(index / 4);
      const column = index % 4;
      x = Math.round(128 + (row % 2 ? 3 - column : column) * (604 / 3));
      y = 114 + row * 164 + (column % 2 ? 14 : -12);
      above = column % 2 === 0;
      hub = index % lineSize === 0;
    }
    const number = padStation(index + 1);
    const code = `ST-${number}`;
    return {
      term,
      x,
      y,
      above,
      hub,
      line,
      code,
      area: `AREA ${number}`,
      subtitle: term.name === '学习册' ? '秋叶原 · AKIHABARA' : `${code} · TOKYO AREA`,
      lineName: lines[line].name,
    };
  });

  const tracks = lines.flatMap(({ color, width }, line) => {
    const stops = stations.filter((station) => station.line === line);
    if (!stops.length) return [];
    const first = stops[0];
    const last = stops[stops.length - 1];
    const previous = stations[stations.indexOf(first) - 1];
    const start =
      count <= 3
        ? { x: 52, y: 455 }
        : count <= 10
          ? { x: 46, y: line ? 475 : 250 }
          : (previous ?? { x: 46, y: first.y + 24 });
    const end =
      count <= 3
        ? { x: 810, y: 105 }
        : count <= 10
          ? { x: 816, y: line ? 392 : 120 }
          : { x: last.x < 430 ? 46 : 814, y: last.y + 28 };
    const route = count > 10 && last !== stations.at(-1) ? [start, ...stops] : [start, ...stops, end];
    return [{ color, width, line, path: transitPath(route), connector: false }];
  });
  if (count > 3 && count <= 10) {
    tracks.push({
      color: '#e60012',
      width: 4,
      line: -1,
      path: transitPath([stations[0], stations[split]]),
      connector: true,
    });
  }
  return { stations, tracks, height };
}

type Station = ReturnType<typeof metroLayout>['stations'][number];
type Point = { x: number; y: number };

function transitPath(points: Point[]) {
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 1; index < points.length; index++) {
    const start = points[index - 1];
    const end = points[index];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const width = Math.abs(dx);
    const height = Math.abs(dy);
    if (width >= 4 && height >= 4 && Math.abs(width - height) >= 10) {
      if (width > height)
        path += ` L ${Math.round(start.x + Math.sign(dx) * (width - height * 0.6))} ${start.y}`;
      else path += ` L ${start.x} ${Math.round(start.y + Math.sign(dy) * (height - width * 0.6))}`;
    }
    path += ` L ${end.x} ${end.y}`;
  }
  return path;
}

function MapDecoration({ height }: { height: number }) {
  const upperTrack = Math.round(height * 0.32);
  return (
    <g className="metro-decor-layer" aria-hidden="true">
      <path
        className="metro-track-river"
        d={`M 720 -20 L 670 ${Math.round(height * 0.34)} L 750 ${Math.round(height * 0.68)} L 685 ${height + 20}`}
      />
      <path
        className="metro-track-ghost"
        d={`M 78 96 L 230 96 L 310 56 L 620 56 L 782 142 L 782 ${height - 110} L 650 ${height - 44} L 180 ${height - 44} L 78 ${height - 135} Z`}
      />
      <path
        className="metro-track-ghost"
        d={`M 40 ${Math.round(height * 0.72)} L 361 ${upperTrack} L 825 ${upperTrack}`}
      />
      <g fill="rgba(255,255,255,0.22)" fontFamily="Oswald, sans-serif" fontSize={10.5} letterSpacing={2.2}>
        <text x={88} y={68}>
          35.6580°N // SHIBUYA SECTOR
        </text>
        <text x={640} y={46}>
          TOKYO METRO // GRID 05
        </text>
        <text x={88} y={height - 24}>
          FAST TRAVEL NETWORK // ONLINE
        </text>
      </g>
      {[
        [230, 96],
        [620, 56],
        [782, Math.round(height * 0.5)],
        [180, height - 44],
      ].map(([x, y]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={5}
          fill="#0b0b0b"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth={1.8}
        />
      ))}
    </g>
  );
}

function StationMarker({ station }: { station: Station }) {
  const { term, x, y, above, hub, subtitle } = station;
  const name = excerptFor(term.name, 8);
  const width = Math.max(122, Math.min(176, Array.from(name).length * 16 + 44));
  const signX = Math.max(18, Math.min(842 - width, x - width / 2));
  const signY = y + (above ? -66 : 22);
  const badgeX = signX + width - 24;
  const badgeY = signY - 10;
  const plate = (x: number, y: number) =>
    `${x + 8},${y} ${x + width},${y - 2} ${x + width - 8},${y + 44} ${x},${y + 46}`;
  return (
    <>
      <title>{`${term.name} (${term.posts.length} 篇)`}</title>
      <g className="node-reticle" transform={`translate(${x} ${y})`}>
        <circle className="node-pulse-ring" r={hub ? 20 : 16} fill="none" stroke="#e60012" strokeWidth={3} />
        <polygon
          className="node-reticle-spikes"
          points="0,-32 7,-14 26,-20 14,-5 32,4 13,10 22,26 5,15 -4,31 -10,13 -28,19 -14,3 -31,-7 -13,-11 -21,-27 -5,-14"
          fill="none"
          stroke="#ffffff"
          strokeWidth={2.2}
          strokeLinejoin="miter"
        />
        <polygon
          points="0,-24 6,-11 19,-15 11,-4 24,3 10,8 16,20 4,11 -3,23 -8,10 -21,14 -10,2 -23,-5 -10,-9 -16,-20 -4,-10"
          fill="rgba(230,0,18,0.25)"
          stroke="#ffe600"
          strokeWidth={1.5}
        />
      </g>
      {hub && <circle cx={x} cy={y} r={15} fill="#0b0b0b" stroke="#ffffff" strokeWidth={2.5} />}
      <circle
        className="node-pin-outer"
        cx={x}
        cy={y}
        r={hub ? 10.5 : 9}
        fill="#ffffff"
        stroke="#0b0b0b"
        strokeWidth={3.2}
      />
      <circle className="node-pin-inner" cx={x} cy={y} r={4.2} fill="#e60012" />
      <line
        x1={x}
        x2={x}
        y1={y + (above ? -13 : 13)}
        y2={signY + (above ? 44 : 0)}
        stroke="#ffffff"
        strokeWidth={2}
        strokeDasharray="3 2"
        opacity={0.85}
      />
      <g className="node-sign-group">
        <polygon className="node-sign-shadow" points={plate(signX + 5, signY + 5)} />
        <polygon className="node-sign-plate" points={plate(signX, signY)} />
        <text className="node-sign-sub" x={signX + 14} y={signY + 15}>
          {excerptFor(subtitle, 15)}
        </text>
        <text className="node-sign-title" x={signX + 13} y={signY + 34}>
          {name}
        </text>
        <polygon
          className="node-count-plate"
          points={`${badgeX + 4},${badgeY} ${badgeX + 30},${badgeY - 1} ${badgeX + 26},${badgeY + 22} ${badgeX},${badgeY + 23}`}
        />
        <text className="node-count-text" x={badgeX + 15} y={badgeY + 11}>
          {term.posts.length}
        </text>
      </g>
    </>
  );
}

export function MetroMap({
  layout,
  active,
  onSelect,
  onOpen,
}: {
  layout: ReturnType<typeof metroLayout>;
  active: number;
  onSelect: (index: number) => void;
  onOpen: () => void;
}) {
  const stationRefs = useRef<Array<SVGGElement | null>>([]);
  const { stations, tracks, height } = layout;
  const selected = stations[active];
  function handleKey(event: KeyboardEvent<SVGGElement>, index: number) {
    const { key } = event;
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (key === 'Enter' && index === active) onOpen();
      else onSelect(index);
      return;
    }
    const forward = key === 'ArrowRight' || key === 'ArrowDown';
    if (forward || key === 'ArrowLeft' || key === 'ArrowUp') {
      event.preventDefault();
      const next = (index + stations.length + (forward ? 1 : -1)) % stations.length;
      onSelect(next);
      stationRefs.current[next]?.focus();
    }
  }
  return (
    <div className="metro-map-stage">
      <div className="metro-stage-topbar">
        <div className="metro-stage-tag">
          <span className="metro-stage-dot" aria-hidden="true" />
          <span>AREA SELECT // TOKYO TRANSIT GRID</span>
        </div>
        <div className="metro-stage-legend" aria-label="线路图例">
          <span className="legend-item">
            <i className="legend-swatch is-main" />
            主干红线
          </span>
          <span className="legend-item">
            <i className="legend-swatch is-loop" />
            都市环线
          </span>
          <span className="legend-item">
            <i className="legend-swatch is-branch" />
            支线/换乘
          </span>
        </div>
      </div>
      <div className="metro-canvas-wrap">
        <svg
          className="metro-svg"
          viewBox={`0 0 ${mapWidth} ${height}`}
          role="group"
          aria-label="东京电车分类路线图"
        >
          <MapDecoration height={height} />
          <g className="metro-tracks-layer" aria-hidden="true">
            {tracks.map(({ line, path, width, color, connector }) => (
              <g key={line}>
                <path className="metro-track-casing" d={path} strokeWidth={width + 7} />
                {!connector && <path className="metro-track-outline" d={path} strokeWidth={width + 2.6} />}
                <path
                  className="metro-track-core"
                  d={path}
                  stroke={color}
                  strokeWidth={width}
                  strokeDasharray={connector ? '10 6' : undefined}
                />
                <path className={`metro-track-pulse${line === selected.line ? ' is-active' : ''}`} d={path} />
              </g>
            ))}
          </g>
          <g className="metro-nodes-layer">
            {stations.map((station, index) => (
              <g
                key={station.term.url}
                ref={(node) => {
                  stationRefs.current[index] = node;
                }}
                className={`metro-node${index === active ? ' is-active' : ''}`}
                tabIndex={0}
                role="button"
                aria-label={`${station.term.name}，${station.subtitle}，共 ${station.term.posts.length} 篇文章`}
                aria-pressed={index === active}
                onClick={() => onSelect(index)}
                onMouseEnter={() => onSelect(index)}
                onKeyDown={(event) => handleKey(event, index)}
              >
                <StationMarker station={station} />
              </g>
            ))}
          </g>
        </svg>
        <div className="metro-watermark" aria-hidden="true">
          TOKYO
          <br />
          FAST TRAVEL
        </div>
      </div>
      <div className="metro-stage-footer">
        <div className="metro-kbd-hints">
          <span>
            <kbd className="metro-kbd">CLICK</kbd>锁定站点情报
          </span>
          <span>
            <kbd className="metro-kbd">←</kbd>
            <kbd className="metro-kbd">→</kbd>沿轨道切换
          </span>
          <span>
            <kbd className="metro-kbd">ENTER</kbd>进入分类归档
          </span>
        </div>
        <span id="p5r-route-telemetry">
          LOCKED: {selected.code} · {selected.term.name} ({selected.term.posts.length})
        </span>
      </div>
    </div>
  );
}
