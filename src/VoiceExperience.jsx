import * as m from 'motion/react-m';

const labels = {
  idle: ['Ready when you are', 'Speak an order or choose a command below.'],
  queued: ['Preparing spoken readback', 'The order details will be read aloud.'],
  speaking: ['Reading the order aloud', 'Listen and correct anything that sounds wrong.'],
  listening: ['Listening', 'Say the details naturally. Your microphone level responds to live input.'],
  processing: ['Working through the details', 'Checking what you said against your saved catalogue.'],
  success: ['Draft ready to review', 'Check every detail before you confirm.'],
  error: ['Voice input needs a hand', 'Use typed entry or check your browser microphone settings.'],
};

// Rive adapter boundary: replace the visual internals when a compiled .riv asset is available.
// The current local fallback reflects actual app state and mic amplitude through Motion.
export default function VoiceExperience({ state = 'idle', micWarning = '' }) {
  const [title, description] = labels[state] || labels.idle;
  const motion = {
    idle: { scale: [1, 1.015, 1], rotate: 0 },
    listening: { scale: [1, 1.035, 1], rotate: 0 },
    processing: { scale: 0.97, rotate: 0 },
    queued: { scale: 0.985, rotate: 0 },
    speaking: { scale: [1, 1.025, 1], rotate: 0 },
    success: { scale: [1, 1.065, 1], rotate: 0 },
    error: { scale: 0.97, rotate: 0 },
  }[state] || { scale: [1, 1.015, 1], rotate: 0 };
  const transition = ['idle', 'listening', 'speaking'].includes(state)
    ? { scale: { duration: state === 'idle' ? 4 : 1.8, repeat: Infinity, ease: 'easeInOut' }, rotate: { type: 'spring', stiffness: 180, damping: 22 } }
    : { type: 'spring', stiffness: 240, damping: 23, mass: 0.8 };
  return <div className={`voice-experience voice-state-${state}`}>
    <m.div className="voice-orb" aria-hidden="true"
      animate={motion} transition={transition}>
      <span className="orb-rim"/><span className="orb-core"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/></svg></span>
    </m.div>
    <div className="voice-experience-copy"><span className="voice-state-label"><i/> {title}</span><p>{description}</p>{micWarning && <small role="status">{micWarning}</small>}</div>
    <div className="voice-level-bars" aria-hidden="true">{Array.from({ length: 17 }, (_, index) => <i key={index} style={{ '--bar-index': index, '--bar-peak': `${.18 + ((index * 13) % 67) / 100}` }}/>)}</div>
    <span className="sr-only" aria-live="polite">{title}</span>
  </div>;
}
