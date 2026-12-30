/**
 * Suoni dell'interfaccia, da terminale: brevi, bassi e generati al momento, senza file da scaricare.
 * Il browser li permette solo dopo un clic o un tasto, a meno che il sito non abbia già il permesso.
 */

interface Note {
  wave: OscillatorType;
  /** Frequenza iniziale e, se cambia, finale, in Hz. */
  from: number;
  to?: number;
  /** Inizio e durata, in secondi. */
  at?: number;
  length: number;
  /** Volume massimo, da 0 a 1. */
  level: number;
  /** Salita, in secondi: più lunga è più morbida. */
  attack?: number;
}

const SOUNDS = {
  /** Una lettera del benvenuto che trova il suo posto. */
  letter: [{ wave: 'square', from: 1900, to: 1500, length: 0.018, level: 0.012 }],
  /** Il benvenuto è completo. */
  welcome: [
    { wave: 'sine', from: 110, to: 165, length: 0.7, level: 0.035, attack: 0.08 },
    { wave: 'triangle', from: 659, length: 0.22, level: 0.022 },
    { wave: 'triangle', from: 988, at: 0.09, length: 0.45, level: 0.022 },
  ],
  /** L'app entra in scena. */
  enter: [
    { wave: 'sine', from: 180, to: 520, length: 0.5, level: 0.025, attack: 0.15 },
    { wave: 'triangle', from: 1319, at: 0.3, length: 0.3, level: 0.01 },
  ],
  click: [{ wave: 'triangle', from: 1250, to: 820, length: 0.035, level: 0.03 }],
  section: [
    { wave: 'triangle', from: 740, length: 0.05, level: 0.025 },
    { wave: 'triangle', from: 1109, at: 0.045, length: 0.08, level: 0.022 },
  ],
  on: [
    { wave: 'triangle', from: 880, length: 0.04, level: 0.025 },
    { wave: 'triangle', from: 1320, at: 0.04, length: 0.06, level: 0.025 },
  ],
  off: [
    { wave: 'triangle', from: 1100, length: 0.04, level: 0.025 },
    { wave: 'triangle', from: 700, at: 0.04, length: 0.06, level: 0.025 },
  ],
  /** Un lavoro finito, come la ricerca dei giri. */
  done: [
    { wave: 'triangle', from: 784, length: 0.1, level: 0.024 },
    { wave: 'triangle', from: 1175, at: 0.08, length: 0.22, level: 0.024 },
  ],
  warn: [
    { wave: 'triangle', from: 440, length: 0.11, level: 0.035 },
    { wave: 'triangle', from: 330, at: 0.13, length: 0.18, level: 0.035 },
  ],
  // Allarmi: più forti degli altri e diversi tra loro, per riconoscerli dal gioco senza guardare l'app.
  /** Qualcuno è appena morto sulla rotta: due colpi acuti. */
  kill: [
    { wave: 'square', from: 1568, length: 0.07, level: 0.07 },
    { wave: 'square', from: 1568, at: 0.13, length: 0.07, level: 0.07 },
    { wave: 'triangle', from: 1175, at: 0.26, length: 0.16, level: 0.1 },
  ],
  /** Possibile camp nei prossimi salti: tre note che scendono. */
  camp: [
    { wave: 'square', from: 988, length: 0.12, level: 0.06 },
    { wave: 'square', from: 784, at: 0.15, length: 0.12, level: 0.06 },
    { wave: 'square', from: 523, at: 0.3, length: 0.28, level: 0.07 },
  ],
  /** Battaglia in corso vicino alla rotta: sirena bassa che sale e scende due volte. */
  fight: [
    { wave: 'sawtooth', from: 220, to: 440, length: 0.32, level: 0.06, attack: 0.03 },
    { wave: 'sawtooth', from: 440, to: 220, at: 0.32, length: 0.32, level: 0.06, attack: 0.02 },
    { wave: 'sawtooth', from: 220, to: 440, at: 0.7, length: 0.32, level: 0.06, attack: 0.03 },
    { wave: 'sawtooth', from: 440, to: 220, at: 1.02, length: 0.32, level: 0.06, attack: 0.02 },
  ],
  /** Sistemi pericolosi sulla rotta: due toni alternati. */
  danger: [
    { wave: 'triangle', from: 659, length: 0.14, level: 0.12 },
    { wave: 'triangle', from: 494, at: 0.17, length: 0.14, level: 0.12 },
    { wave: 'triangle', from: 659, at: 0.34, length: 0.14, level: 0.12 },
    { wave: 'triangle', from: 494, at: 0.51, length: 0.22, level: 0.12 },
  ],
} satisfies Record<string, Note[]>;

/** Suoni che avvisano di un pericolo: si sentono anche con l'app dietro al gioco. */
export const ALARMS = ['kill', 'camp', 'fight', 'danger'] as const satisfies readonly (keyof typeof SOUNDS)[];
export type AlarmName = (typeof ALARMS)[number];

export type SoundName = keyof typeof SOUNDS;
export const SOUND_NAMES = Object.keys(SOUNDS) as SoundName[];

/** Toglie il fruscio acuto delle onde quadre. */
const SOFTEN = 5000;
const SILENCE = 0.0001;

/** Mette in programma un suono e dice quando finisce. Vale anche fuori dal tempo reale, per misurarlo. */
export function schedule(context: BaseAudioContext, name: SoundName, start = context.currentTime): number {
  const soft = new BiquadFilterNode(context, { type: 'lowpass', frequency: SOFTEN });
  soft.connect(context.destination);
  const ends = (SOUNDS[name] as Note[]).map(({ wave, from, to, at = 0, length, level, attack = 0.004 }) => {
    const begin = start + at;
    const end = begin + length;
    const tone = new OscillatorNode(context, { type: wave, frequency: from });
    const volume = new GainNode(context, { gain: 0 });
    if (to) {
      tone.frequency.setValueAtTime(from, begin);
      tone.frequency.exponentialRampToValueAtTime(to, end);
    }
    volume.gain.setValueAtTime(SILENCE, begin);
    volume.gain.exponentialRampToValueAtTime(level, begin + attack);
    volume.gain.exponentialRampToValueAtTime(SILENCE, end);
    tone.connect(volume).connect(soft);
    tone.start(begin);
    tone.stop(end);
    return end;
  });
  return Math.max(...ends);
}

let context: AudioContext | undefined;
let enabled = true;

export function enableSound(on: boolean): void {
  enabled = on;
}

export function play(name: SoundName): void {
  // Un allarme deve arrivare anche a chi sta giocando, con l'app nascosta.
  const alarm = (ALARMS as readonly SoundName[]).includes(name);
  if (!enabled || (document.hidden && !alarm) || typeof AudioContext === 'undefined') return;
  context ??= new AudioContext({ latencyHint: 'interactive' });
  const ready = context;
  if (ready.state === 'running') schedule(ready, name);
  // Senza un clic resta bloccato: un suono in ritardo sarebbe peggio di nessun suono.
  else if (navigator.userActivation?.isActive ?? true) void ready.resume().then(() => schedule(ready, name)).catch(() => {});
}

const CONTROLS = 'button, a[href], summary, select, [role="button"], [role="tab"], [role="option"], g.body';

/** Un ascolto solo per tutta l'app: i componenti non devono occuparsene. */
export function soundControls(): () => void {
  const clicked = (event: MouseEvent) => {
    const at = event.target instanceof Element ? event.target : undefined;
    // Gli interruttori suonano quando cambiano, qui sotto.
    if (!at || at.closest('label, input')) return;
    const control = at.closest(CONTROLS);
    if (control) play(control.matches('.neocom a') ? 'section' : 'click');
  };
  const changed = (event: Event) => {
    const at = event.target;
    if (at instanceof HTMLInputElement && at.type === 'checkbox') play(at.checked ? 'on' : 'off');
    else if (at instanceof HTMLInputElement && ['radio', 'range'].includes(at.type)) play('click');
  };
  // In cattura, perché qualche componente ferma l'evento.
  document.addEventListener('click', clicked, true);
  document.addEventListener('change', changed, true);
  return () => {
    document.removeEventListener('click', clicked, true);
    document.removeEventListener('change', changed, true);
  };
}
