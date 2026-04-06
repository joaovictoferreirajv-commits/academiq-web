import { useThemeStore } from '../../store/themeStore'
import { AnimatePresence, motion } from 'framer-motion'

const lightOrbs = [
  { color: 'rgba(56,189,248,0.20)', size: 480, top: '-10%', left: '-5%', duration: 22 },
  { color: 'rgba(167,139,250,0.15)', size: 400, top: '40%', right: '-10%', duration: 26 },
  { color: 'rgba(249,168,212,0.10)', size: 350, bottom: '-5%', left: '30%', duration: 30 },
]

const darkOrbs = [
  { color: 'rgba(30,64,175,0.25)', size: 480, top: '-10%', left: '-5%', duration: 22 },
  { color: 'rgba(67,56,202,0.20)', size: 400, top: '40%', right: '-10%', duration: 26 },
  { color: 'rgba(91,33,182,0.15)', size: 350, bottom: '-5%', left: '30%', duration: 30 },
]

export default function MeshBackground() {
  const { theme, isTransitioning } = useThemeStore()
  const orbs = theme === 'dark' ? darkOrbs : lightOrbs

  return (
    <>
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {orbs.map((orb, i) => (
          <div
            key={`${theme}-${i}`}
            className="absolute rounded-full sm:scale-100 scale-75"
            style={{
              background: orb.color,
              width: orb.size,
              height: orb.size,
              top: orb.top,
              left: orb.left,
              right: orb.right,
              bottom: orb.bottom,
              filter: 'blur(120px)',
              animation: `drift ${orb.duration}s ease-in-out infinite alternate`,
              animationDelay: `${i * -7}s`,
            }}
          />
        ))}
      </div>

      {/* Theme transition overlay */}
      <AnimatePresence>
        {isTransitioning && (
          <motion.div
            className="pointer-events-none fixed inset-0 z-[9999]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            style={{
              background:
                theme === 'dark'
                  ? 'linear-gradient(135deg, #0A1628 0%, #1E3A5F 100%)'
                  : 'linear-gradient(135deg, #F0F7FF 0%, #E0F2FE 100%)',
            }}
          />
        )}
      </AnimatePresence>
    </>
  )
}
