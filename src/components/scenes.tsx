/** Small landscapes of Taiwan, drawn in flat layers. Colors come from the theme so night mode is the same place after dark. */
import type { ReactNode } from 'react'

const V = (n: string) => `var(--${n})`
const Sky = ({ warm = true }: { warm?: boolean }) => (
  <><defs><linearGradient id={warm ? 'sky-w' : 'sky-c'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={V(warm ? 'sky-a' : 'sky-b')} /><stop offset="1" stopColor={V(warm ? 'sky-b' : 'sky-a')} /></linearGradient></defs>
    <rect width="400" height="200" fill={`url(#${warm ? 'sky-w' : 'sky-c'})`} /></>
)
const Sun = ({ x, y, r = 22 }: { x: number; y: number; r?: number }) => (<><circle cx={x} cy={y} r={r * 1.75} fill={V('glow')} opacity=".45" /><circle cx={x} cy={y} r={r} fill={V('sun')} /></>)
const Cloud = ({ x, y, s = 1, o = .9 }: { x: number; y: number; s?: number; o?: number }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} opacity={o} fill={V('cloud')} d="M0 14c0-6 6-9 11-8 2-7 14-9 18-2 5-3 12 0 12 5 6 0 9 5 7 9H4c-3 0-4-2-4-4Z" />
)
const far = <path d="M0 128 48 92l26 18 44-46 40 40 34-24 48 44 40-32 46 34 34-22 40 30v66H0Z" fill={V('hill-1')} />
const mid = <path d="M0 150c40-34 76-30 112-6 30-34 74-38 116-4 36-28 92-26 172 10v50H0Z" fill={V('hill-2')} />

const Trees = ({ at }: { at: [number, number, number][] }) => (
  <>{at.map(([x, y, s], i) => <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><rect x="-1.5" y="0" width="3" height="9" fill={V('hill-5')} /><ellipse cx="0" cy="-5" rx="8" ry="10" fill={V('hill-4')} /><path d="M0-15a8 10 0 0 1 8 10 8 10 0 0 1-5 9c3-6 2-13-3-19Z" fill={V('hill-5')} /></g>)}</>
)

/** Taipei 101: a stem, eight flared tiers, a crown and a spire. */
export const Tower = ({ x, y, s = 1, fill = 'hill-4' }: { x: number; y: number; s?: number; fill?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={V(fill)}>
    <path d="M-13 0h26l-3-26h-20Z" />
    {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M-9 ${-27 - i * 9}h18l3.4-8.4h-24.8Z`} opacity={i % 2 ? .92 : 1} />)}
    <path d="M-7-99h14v-6h-14ZM-4-106h8v-7h-8ZM-1-113h2v-22h-2Z" />
  </g>
)

const scenes: Record<string, ReactNode> = {
  // Home: the city basin with the stepping-stone path the course is named for
  home: <><Sky /><Sun x={306} y={66} r={24} /><Cloud x={60} y={34} s={1.1} /><Cloud x={214} y={22} s={.8} o={.7} />{far}
    <Tower x={244} y={156} s={.86} fill="hill-3" />
    <g fill={V('hill-3')} opacity=".85"><path d="M150 160v-26h16v26ZM170 160v-40h14v40ZM188 160v-28h18v28ZM210 160v-20h14v20ZM268 160v-32h13v32ZM285 160v-20h17v20Z" /></g>
    <path d="M0 158c60-22 120-18 180-6 70 14 150-14 220-8v56H0Z" fill={V('hill-3')} /><path d="M0 178c70-20 150-18 230-8 60 8 120-6 170-14v44H0Z" fill={V('hill-4')} />
    <Trees at={[[24, 158, 1], [44, 160, .8], [352, 146, 1.05], [374, 148, .85], [330, 152, .7]]} />
    <g fill={V('glow')}><ellipse cx="206" cy="196" rx="19" ry="5" /><ellipse cx="232" cy="186" rx="15" ry="4" /><ellipse cx="262" cy="178" rx="12" ry="3.2" /><ellipse cx="288" cy="171.500" rx="9" ry="2.5" /><ellipse cx="308" cy="166" rx="7" ry="2" /></g></>,
  // 1: tea terraces
  tea: <><Sky /><Sun x={86} y={58} r={18} /><Cloud x={250} y={34} />{far}{mid}
    <path d="M0 200V146c60-24 140-20 210 2s130 18 190 2v50Z" fill={V('hill-3')} />
    <g fill="none" stroke={V('hill-4')} strokeWidth="7" strokeLinecap="round"><path d="M-6 160c60-22 140-18 210 4s130 18 200 0" /><path d="M-6 175c64-20 140-17 210 4s130 17 200 1" /><path d="M-6 190c64-18 140-15 210 5s130 15 200 2" /></g>
    <g><circle cx="236" cy="146" r="4" fill={V('sun')} /><path d="M226 145h20l-10-9Z" fill={V('glow')} /><path d="M231 150h10l3 16h-16Z" fill={V('brick')} /></g></>,
  // 2: Jade Mountain above the cloud
  peak: <><Sky warm={false} /><Sun x={312} y={54} r={17} /><path d="M0 170 70 104l34 22 82-94 34 38 22-14 70 72 34-20 54 48v44H0Z" fill={V('hill-3')} />
    <path d="m186 32 34 38-12 8-10-12-16 14-14-10-10 10-4-10Z" fill={V('cloud')} /><path d="M186 32 220 70l22-14 70 72-60 20-40-50Z" fill={V('hill-4')} opacity=".35" />
    <path d="M0 176 60 140l50 24 70-30 80 34 60-26 80 30v28H0Z" fill={V('hill-4')} /><Cloud x={20} y={122} s={2} /><Cloud x={150} y={138} s={1.7} o={.8} /><Cloud x={280} y={118} s={2.1} /></>,
  // 3: corner breakfast shop
  shop: <><Sky /><Sun x={342} y={48} r={15} />{far}<path d="M0 168h400v32H0Z" fill={V('hill-2')} />
    <path d="M92 74h216v98H92Z" fill={V('cloud')} /><path d="M92 50h216v26H92Z" fill={V('hill-4')} />
    <g>{Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${84 + i * 26} 76h26v16a13 9 0 0 1-26 0Z`} fill={V(i % 2 ? 'cloud' : 'sun')} />)}</g>
    <path d="M112 116h76v28h-76Z" fill={V('glow')} /><path d="M104 144h92v28h-92Z" fill={V('brick')} /><path d="M220 112h64v60h-64Z" fill={V('hill-3')} /><path d="M226 118h24v54h-24ZM254 118h24v54h-24Z" fill={V('hill-1')} />
    <g fill={V('hill-5')}><path d="M124 138h14v6h-14Z" /><path d="M150 134h20v10h-20Z" /><path d="M334 172v-12h22v12h-4v8h-3v-8h-8v8h-3v-8Z" /></g>
    <g stroke={V('cloud')} strokeWidth="2.500" strokeLinecap="round" fill="none"><path d="M154 130c-3-4 3-5 0-9M165 130c-3-4 3-5 0-9" /></g></>,
  // 4: arcade street with upright signs
  street: <><Sky warm={false} /><Cloud x={164} y={24} s={1.2} />
    <path d="M0 40h64v160H0ZM74 62h56v138H74Z" fill={V('hill-2')} /><path d="M270 54h54v146h-54ZM336 32h64v168h-64Z" fill={V('hill-2')} /><path d="M64 40h10v160H64ZM324 54h12v146h-12Z" fill={V('hill-3')} />
    <g fill={V('cloud')} opacity=".75">{[56, 82, 108].flatMap((y) => [10, 34, 350, 374].map((x) => <path key={x + '-' + y} d={`M${x} ${y}h14v14h-14Z`} />))}{[78, 102].flatMap((y) => [84, 106, 280, 300].map((x) => <path key={x + '-' + y} d={`M${x} ${y}h12v12h-12Z`} />))}</g>
    <path d="M0 140h130v10H0ZM270 140h130v10H270Z" fill={V('hill-4')} />
    <g><rect x="132" y="66" width="22" height="62" rx="3" fill={V('sun')} /><rect x="246" y="58" width="24" height="70" rx="3" fill={V('hill-4')} /><rect x="156" y="92" width="16" height="42" rx="3" fill={V('lamp')} /></g>
    <g className="zh" fill={V('cloud')} fontSize="15" textAnchor="middle"><text x="143" y="86">早</text><text x="143" y="104">餐</text><text x="143" y="122">店</text><text x="258" y="80">書</text><text x="258" y="99">店</text></g>
    <path d="M0 176h400v24H0Z" fill={V('hill-3')} /><path d="M150 200 184 150h32l34 50Z" fill={V('hill-1')} />
    <g transform="translate(290 156)" fill={V('hill-5')}><circle cx="6" cy="26" r="7" /><circle cx="40" cy="26" r="7" /><path d="M4 18h12l4-16h7l-2 5-3 11h16c4 0 6 4 6 8h-8a8 8 0 0 0-14 0H14a8 8 0 0 0-10-3Z" /></g></>,
  // 5: the MRT on its viaduct
  mrt: <><Sky /><Sun x={64} y={48} r={16} /><Cloud x={262} y={26} s={1.2} />{far}<Tower x={318} y={150} s={.72} fill="hill-2" />{mid}
    <path d="M0 126h400v12H0Z" fill={V('hill-4')} /><path d="M46 138h20l-5 62H51ZM190 138h20l-5 62h-10ZM334 138h20l-5 62h-10Z" fill={V('hill-4')} />
    <path d="M36 84h272c16 0 28 16 32 40H36Z" fill={V('cloud')} /><path d="M36 108h302l2 16H36Z" fill={V('sun')} /><g fill={V('hill-3')}>{[46, 84, 122, 160, 198, 236, 272].map((x) => <path key={x} d={`M${x} 91h${x === 272 ? 26 : 28}v13h-${x === 272 ? 26 : 28}Z`} />)}<path d="M304 91h8c8 1 13 6 16 13h-24Z" /></g>
    <path d="M0 184h400v16H0Z" fill={V('hill-3')} /><Trees at={[[110, 180, .9], [134, 182, .7], [266, 180, .9], [286, 182, .7]]} /></>,
  // 6: night market lanterns, always at dusk
  market: <><rect width="400" height="200" fill={V('hill-5')} /><path d="M0 108 60 78l70 26 64-34 78 34 58-24 70 30v90H0Z" fill={V('hill-4')} opacity=".6" />
    <path d="M-4 22c90 40 200 40 404 0" fill="none" stroke={V('hill-3')} strokeWidth="2" />
    {[[30, 34], [88, 46], [148, 52], [210, 52], [272, 46], [332, 36], [382, 26]].map(([x, y], i) => <g key={x} transform={`translate(${x} ${y})`}><circle cy="13" r="19" fill={V('lamp')} opacity=".18" /><path d="M-4-1h8v3h-8ZM-4 24h8v3h-8Z" fill={V('lamp')} /><ellipse cy="13" rx="13" ry="11" fill={V(i % 2 ? 'sun' : 'lamp')} /><path d="M-5 3c-3 6-3 14 0 20M5 3c3 6 3 14 0 20" stroke={V('brick')} strokeWidth="1" fill="none" opacity=".6" /></g>)}
    {[[22, 'sun'], [148, 'hill-3'], [274, 'lamp']].map(([x, c]) => <g key={x}><path d={`M${x} 122h104v50h-104Z`} fill={V('glow')} opacity=".9" />{Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${Number(x) - 5 + i * 19} 104h19v18a9.500 7 0 0 1-19 0Z`} fill={V(i % 2 ? 'cloud' : (c as string))} />)}<path d={`M${x} 152h104v34h-104Z`} fill={V('brick')} /></g>)}
    <path d="M0 184h400v16H0Z" fill={V('hill-4')} /><g fill={V('hill-5')}><circle cx="136" cy="150" r="7" /><path d="M126 190c0-22 3-32 10-32s10 10 10 32Z" /><circle cx="262" cy="154" r="6.500" /><path d="M253 190c0-20 3-29 9-29s9 9 9 29Z" /></g></>,
  // 7: temple with a swallowtail roof
  temple: <><Sky /><Sun x={322} y={58} r={18} /><Cloud x={34} y={36} s={1.2} />{far}{mid}
    <path d="M0 176h400v24H0Z" fill={V('hill-3')} /><path d="M112 176v-50h176v50Z" fill={V('glow')} /><path d="M122 176v-50h10v50ZM166 176v-50h10v50ZM224 176v-50h10v50ZM268 176v-50h10v50Z" fill={V('brick')} /><path d="M184 176v-36h32v36Z" fill={V('hill-5')} />
    <path d="M70 118c20 0 40-14 50-32h160c10 18 30 32 50 32-14 8-26 10-36 10H106c-10 0-22-2-36-10Z" fill={V('sun')} />
    <path d="M100 70c10 14 22 18 34 18h132c12 0 24-4 34-18-6 24-20 28-32 28H132c-12 0-26-4-32-28Z" fill={V('brick')} /><path d="M196 88c0-10 8-10 8-18 4 6 8 10 2 18Z" fill={V('lamp')} />
    <path d="M100 176h200l10 10H90Z" fill={V('hill-1')} /><Trees at={[[48, 168, 1.2], [352, 168, 1.2], [374, 172, .9]]} /></>,
  // 8: sunrise from the summit
  summit: <><Sky /><Sun x={200} y={104} r={34} />
    <Cloud x={-10} y={96} s={2.6} o={.9} /><Cloud x={96} y={112} s={2.2} o={.8} /><Cloud x={210} y={110} s={2.4} o={.85} /><Cloud x={300} y={94} s={2.6} o={.9} />
    <path d="M0 146 60 120l40 18 52-14 60 20 70-24 60 22 58-14v72H0Z" fill={V('hill-3')} /><path d="M150 200 246 122l22 10 30-8 102 76Z" fill={V('hill-4')} /><path d="M246 122l22 10-20 30-40 38h-58Z" fill={V('hill-5')} opacity=".35" />
    <g transform="translate(262 100)" fill={V('hill-5')}><circle cx="0" cy="4" r="4.500" /><path d="M-5 28c-1-12 0-19 5-19s6 7 5 19Z" /><path d="M8 6h1.800v23H8Z" /></g></>,
}

export const levelScene = ['tea', 'peak', 'shop', 'street', 'mrt', 'market', 'temple', 'summit']

export function Scene({ name, className = '' }: { name: string; className?: string }) {
  return <svg viewBox="0 0 400 200" preserveAspectRatio={name === 'home' ? 'xMidYMid slice' : 'xMidYMax slice'} className={`block w-full ${className}`} aria-hidden="true">{scenes[name]}</svg>
}
