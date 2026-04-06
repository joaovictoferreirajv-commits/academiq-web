import { useRef, useEffect } from 'react'

function lerp(a: number, b: number, t: number) { return a + (b - a) * t }

export default function InteractiveAvatar() {
  const headRef   = useRef<SVGGElement>(null)
  const pupilsRef = useRef<SVGGElement>(null)
  const pupilLRef = useRef<SVGCircleElement>(null)
  const pupilRRef = useRef<SVGCircleElement>(null)
  const rafRef    = useRef<number>(0)
  const blinkRef  = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cur = useRef({ hx: 0, hy: 0, hr: 0, px: 0, py: 0 })
  const tgt = useRef({ hx: 0, hy: 0, hr: 0, px: 0, py: 0 })

  useEffect(() => {
    const PIVOT_X = 158, PIVOT_Y = 142
    const onMove = (e: MouseEvent) => {
      const scene = headRef.current?.ownerSVGElement
      if (!scene) return
      const pt = scene.createSVGPoint()
      pt.x = e.clientX; pt.y = e.clientY
      const ctm = scene.getScreenCTM()
      if (!ctm) return
      const svgP = pt.matrixTransform(ctm.inverse())
      const dx = svgP.x - PIVOT_X, dy = svgP.y - PIVOT_Y
      const angle = Math.atan2(dy, dx)
      const force = Math.min(Math.hypot(dx, dy) / 500, 1)
      let rot = Math.atan2(dy, dx) * (180 / Math.PI)
      rot = (rot < -90 || rot > 90) ? (rot > 0 ? 20 : -20) : rot * 0.25
      tgt.current = {
        hx: Math.cos(angle) * (8 * force), hy: Math.sin(angle) * (8 * force), hr: rot,
        px: Math.cos(angle) * (4 * force), py: Math.sin(angle) * (4 * force),
      }
    }
    window.addEventListener('mousemove', onMove)
    function tick() {
      const c = cur.current, t = tgt.current
      c.hx = lerp(c.hx, t.hx, 0.08); c.hy = lerp(c.hy, t.hy, 0.08)
      c.hr = lerp(c.hr, t.hr, 0.06)
      c.px = lerp(c.px, t.px, 0.12); c.py = lerp(c.py, t.py, 0.12)
      if (headRef.current) {
        headRef.current.style.transform = `translate(${c.hx}px,${c.hy}px) rotate(${c.hr}deg)`
        headRef.current.style.transformOrigin = `${PIVOT_X}px ${PIVOT_Y}px`
      }
      if (pupilsRef.current) pupilsRef.current.style.transform = `translate(${c.px}px,${c.py}px)`
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    function scheduleBlink() {
      blinkRef.current = setTimeout(() => { doBlink(); scheduleBlink() }, 2500 + Math.random() * 3000)
    }
    function doBlink() {
      ;[pupilLRef.current, pupilRRef.current].forEach(el => {
        if (!el) return
        el.style.transition = 'transform 0.08s'; el.style.transformOrigin = 'center'
        el.style.transform = 'scaleY(0.1)'
        setTimeout(() => { if (el) el.style.transform = 'scaleY(1)' }, 120)
      })
    }
    scheduleBlink()
    return () => {
      window.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(rafRef.current)
      if (blinkRef.current) clearTimeout(blinkRef.current)
    }
  }, [])

  return (
    <svg viewBox="0 0 320 320" fill="none" xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', maxWidth: 340, filter: 'drop-shadow(0 20px 60px rgba(56,189,248,0.18))' }}>
      <defs>
        <linearGradient id="deskGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#CBD5E1"/><stop offset="100%" stopColor="#94A3B8"/>
        </linearGradient>
        <linearGradient id="monitorGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E293B"/><stop offset="100%" stopColor="#0F172A"/>
        </linearGradient>
        <linearGradient id="screenGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E0F2FE"/><stop offset="100%" stopColor="#BAE6FD"/>
        </linearGradient>
        <linearGradient id="shirtGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#60A5FA"/><stop offset="100%" stopColor="#3B82F6"/>
        </linearGradient>
        <linearGradient id="skinGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDDCB5"/><stop offset="100%" stopColor="#F9C58A"/>
        </linearGradient>
        <linearGradient id="hairGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E293B"/><stop offset="100%" stopColor="#0F172A"/>
        </linearGradient>
        <linearGradient id="chairGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#475569"/><stop offset="100%" stopColor="#334155"/>
        </linearGradient>
        <radialGradient id="glassGrad" cx="50%" cy="30%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.4)"/><stop offset="100%" stopColor="rgba(255,255,255,0.05)"/>
        </radialGradient>
        <radialGradient id="shadowGrad" cx="50%" cy="50%">
          <stop offset="0%" stopColor="rgba(0,0,0,0.12)"/><stop offset="100%" stopColor="rgba(0,0,0,0)"/>
        </radialGradient>
        <filter id="softShadow"><feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="rgba(0,0,0,0.15)"/></filter>
      </defs>
      {/* Ground shadow */}
      <ellipse cx="160" cy="308" rx="90" ry="10" fill="url(#shadowGrad)"/>
      {/* Chair */}
      <rect x="108" y="155" width="50" height="95" rx="14" fill="url(#chairGrad)" filter="url(#softShadow)"/>
      <rect x="95" y="240" width="75" height="18" rx="9" fill="#475569"/>
      <rect x="100" y="255" width="10" height="50" rx="4" fill="#334155"/>
      <rect x="155" y="255" width="10" height="50" rx="4" fill="#334155"/>
      <rect x="88" y="205" width="16" height="50" rx="7" fill="#394960"/>
      {/* Desk */}
      <rect x="30" y="258" width="260" height="16" rx="8" fill="url(#deskGrad)" filter="url(#softShadow)"/>
      <rect x="45" y="272" width="12" height="40" rx="5" fill="#94A3B8"/>
      <rect x="263" y="272" width="12" height="40" rx="5" fill="#94A3B8"/>
      {/* Monitor stand */}
      <rect x="148" y="218" width="14" height="42" rx="5" fill="#94A3B8"/>
      <rect x="133" y="255" width="44" height="8" rx="4" fill="#64748B"/>
      {/* Monitor */}
      <rect x="95" y="128" width="120" height="90" rx="12" fill="url(#monitorGrad)" filter="url(#softShadow)"/>
      <rect x="102" y="135" width="106" height="76" rx="7" fill="url(#screenGrad)"/>
      <rect x="104" y="135" width="30" height="74" rx="4" fill="rgba(255,255,255,0.15)"/>
      {/* Screen code lines */}
      <rect x="110" y="145" width="40" height="6" rx="3" fill="rgba(56,189,248,0.7)"/>
      <rect x="110" y="157" width="70" height="5" rx="2.5" fill="rgba(56,189,248,0.45)"/>
      <rect x="110" y="168" width="55" height="5" rx="2.5" fill="rgba(56,189,248,0.45)"/>
      <rect x="110" y="179" width="80" height="5" rx="2.5" fill="rgba(56,189,248,0.35)"/>
      <rect x="110" y="190" width="45" height="5" rx="2.5" fill="rgba(129,140,248,0.6)"/>
      {/* Blinking cursor */}
      <rect x="158" y="190" width="2" height="10" rx="1" fill="rgba(56,189,248,0.9)">
        <animate attributeName="opacity" values="1;0;1" dur="1.2s" repeatCount="indefinite"/>
      </rect>
      {/* Keyboard */}
      <rect x="95" y="251" width="85" height="10" rx="4" fill="#475569"/>
      <rect x="98" y="253" width="79" height="6" rx="2" fill="#334155"/>
      {[0,1,2,3,4,5,6,7,8].map(i => <rect key={i} x={100+i*8} y={254} width="6" height="4" rx="1" fill="#4A5568"/>)}
      {/* Mouse */}
      <rect x="190" y="251" width="22" height="14" rx="7" fill="#475569"/>
      <line x1="201" y1="251" x2="201" y2="265" stroke="#334155" strokeWidth="1.5"/>
      {/* Coffee mug */}
      <rect x="55" y="236" width="22" height="24" rx="4" fill="#94A3B8"/>
      <path d="M77 243 Q86 243 86 250 Q86 257 77 257" fill="none" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round"/>
      <rect x="57" y="236" width="18" height="5" rx="2" fill="#7FB3D0" opacity="0.7"/>
      {/* Headphones */}
      <path d="M125 242 L125 275 Q125 285 135 285 L165 285 Q175 285 175 275 L175 242 Z" fill="#1E293B"/>
      <rect x="118" y="279" width="32" height="14" rx="7" fill="#0F172A"/>
      <rect x="118" y="279" width="32" height="6" rx="3" fill="#1E293B"/>
      <rect x="124" y="281" width="20" height="3" rx="1.5" fill="rgba(255,255,255,0.3)"/>
      <rect x="165" y="279" width="32" height="14" rx="7" fill="#0F172A"/>
      <rect x="165" y="279" width="32" height="6" rx="3" fill="#1E293B"/>
      <rect x="171" y="281" width="20" height="3" rx="1.5" fill="rgba(255,255,255,0.3)"/>
      {/* Body/torso */}
      <path d="M112 155 Q112 235 112 242 L198 242 Q198 235 198 155 Q198 142 155 142 Q112 142 112 155 Z"
        fill="url(#shirtGrad)" filter="url(#softShadow)"/>
      <rect x="140" y="185" width="28" height="22" rx="5" fill="rgba(255,255,255,0.12)"/>
      {/* Left arm */}
      <path d="M112 165 Q95 180 90 210 Q88 225 100 230 L118 232 Q118 210 130 190 Z" fill="url(#shirtGrad)"/>
      <ellipse cx="95" cy="235" rx="13" ry="10" fill="url(#skinGrad)"/>
      {/* Right arm */}
      <path d="M198 165 Q215 180 220 210 Q222 225 210 230 L192 232 Q192 210 180 190 Z" fill="url(#shirtGrad)"/>
      <ellipse cx="215" cy="235" rx="13" ry="10" fill="url(#skinGrad)"/>
      {/* Head group — follows cursor */}
      <g ref={headRef}>
        {/* Neck */}
        <rect x="147" y="132" width="22" height="22" rx="8" fill="url(#skinGrad)"/>
        {/* Face */}
        <ellipse cx="158" cy="105" rx="40" ry="42" fill="url(#skinGrad)" filter="url(#softShadow)"/>
        {/* Hair */}
        <ellipse cx="158" cy="72" rx="36" ry="22" fill="url(#hairGrad)"/>
        <ellipse cx="125" cy="95" rx="14" ry="22" fill="url(#hairGrad)"/>
        <ellipse cx="191" cy="95" rx="14" ry="22" fill="url(#hairGrad)"/>
        <ellipse cx="158" cy="85" rx="36" ry="18" fill="url(#hairGrad)"/>
        <ellipse cx="148" cy="68" rx="12" ry="6" fill="rgba(255,255,255,0.08)" transform="rotate(-20,148,68)"/>
        {/* Ears */}
        <ellipse cx="118" cy="108" rx="8" ry="10" fill="url(#skinGrad)"/>
        <ellipse cx="119" cy="108" rx="4" ry="6" fill="#F5B882" opacity="0.5"/>
        <ellipse cx="198" cy="108" rx="8" ry="10" fill="url(#skinGrad)"/>
        <ellipse cx="197" cy="108" rx="4" ry="6" fill="#F5B882" opacity="0.5"/>
        {/* Eyebrows */}
        <path d="M134 89 Q141 85 148 88" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M168 88 Q175 85 182 89" fill="none" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round"/>
        {/* Glasses */}
        <rect x="130" y="96" width="30" height="20" rx="8" fill="url(#glassGrad)" stroke="#1E293B" strokeWidth="1.8"/>
        <rect x="166" y="96" width="30" height="20" rx="8" fill="url(#glassGrad)" stroke="#1E293B" strokeWidth="1.8"/>
        <path d="M160 105 L166 105" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round"/>
        <path d="M130 103 Q122 103 118 106" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
        <path d="M196 103 Q204 103 198 106" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
        {/* Glasses shine */}
        <ellipse cx="138" cy="101" rx="4" ry="3" fill="rgba(255,255,255,0.35)" transform="rotate(-20,138,101)"/>
        <ellipse cx="174" cy="101" rx="4" ry="3" fill="rgba(255,255,255,0.35)" transform="rotate(-20,174,101)"/>
        {/* Eyes */}
        <ellipse cx="145" cy="106" rx="10" ry="8" fill="white"/>
        <ellipse cx="181" cy="106" rx="10" ry="8" fill="white"/>
        <circle cx="145" cy="106" r="6" fill="#3D4A6B"/>
        <circle cx="181" cy="106" r="6" fill="#3D4A6B"/>
        {/* Pupils — follow cursor */}
        <g ref={pupilsRef}>
          <circle ref={pupilLRef} cx="145" cy="106" r="3.5" fill="#0F172A"/>
          <circle ref={pupilRRef} cx="181" cy="106" r="3.5" fill="#0F172A"/>
          <circle cx="147" cy="103" r="1.5" fill="rgba(255,255,255,0.9)"/>
          <circle cx="183" cy="103" r="1.5" fill="rgba(255,255,255,0.9)"/>
        </g>
        {/* Nose */}
        <path d="M155 112 Q158 118 161 112" fill="none" stroke="#E8A96A" strokeWidth="1.5" strokeLinecap="round"/>
        {/* Smile */}
        <path d="M144 122 Q158 132 172 122" fill="none" stroke="#CC7A3E" strokeWidth="2" strokeLinecap="round"/>
        {/* Dimples */}
        <circle cx="144" cy="122" r="1.5" fill="#E8A96A" opacity="0.6"/>
        <circle cx="172" cy="122" r="1.5" fill="#E8A96A" opacity="0.6"/>
      </g>
    </svg>
  )
}
