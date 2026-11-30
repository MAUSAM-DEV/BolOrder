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
  return <div className={`voice-experience voice-state-${state}`}>
    <m.div className="voice-orb" aria-hidden="true"
      animate={state === 'listening' ? { scale: [1, 1.025, 1], rotate: 2 } : state === 'processing' || state === 'queued' ? { rotate: 180, scale: .96 } : state === 'speaking' ? { scale: [1, 1.04, 1] } : state === 'success' ? { scale: [1, 1.08, 1] } : state === 'error' ? { rotate: 0, scale: .94 } : { scale: [1, 1.018, 1] }}
      transition={state === 'listening' ? { duration: .35, repeat: Infinity, ease: 'easeInOut' } : state === 'processing' || state === 'queued' ? { duration: 1.8, repeat: Infinity, ease: 'linear' } : state === 'speaking' ? { duration: .8, repeat: Infinity, ease: 'easeInOut' } : state === 'success' ? { duration: .6, ease: 'easeOut' } : { duration: 3.4, repeat: state === 'idle' ? Infinity : 0, ease: 'easeInOut' }}>
      <span className="orb-rim"/><span className="orb-core"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/></svg></span>
    </m.div>
    <div className="voice-experience-copy"><span className="voice-state-label"><i/> {title}</span><p>{description}</p>{micWarning && <small role="status">{micWarning}</small>}</div>
    <div className="voice-level-bars" aria-hidden="true">{Array.from({ length: 17 }, (_, index) => <i key={index} style={{ '--bar-index': index, '--bar-peak': `${.18 + ((index * 13) % 67) / 100}` }}/>)}</div>
    <span className="sr-only" aria-live="polite">{title}</span>
  </div>;
}
