export type AudioStatus = 'starting' | 'speaking' | 'ready' | 'unavailable' | 'error';

export interface ListeningVoiceEnvironment {
  synthesis: Pick<SpeechSynthesis, 'getVoices' | 'speak' | 'cancel'>;
  createUtterance: (text: string) => SpeechSynthesisUtterance;
}

function browserEnvironment(): ListeningVoiceEnvironment | null {
  if (typeof window === 'undefined' || !window.speechSynthesis ||
      typeof window.SpeechSynthesisUtterance !== 'function') return null;
  return {
    synthesis: window.speechSynthesis,
    createUtterance: text => new window.SpeechSynthesisUtterance(text),
  };
}

// Browser-only adapter. Native Expo has no installed speech module: report
// unavailable rather than importing a dependency or pretending audio played.
// No playback occurs on creation. Empty voice lists may load later; every
// explicit play retries discovery and requests English via lang in the meantime.
export function createListeningAudio(environment = browserEnvironment()) {
  let current: SpeechSynthesisUtterance | null = null;
  const stop = () => {
    if (!current) return;
    current.onstart = null; current.onend = null; current.onerror = null;
    current = null;
    try { environment?.synthesis.cancel(); } catch { /* Fallback remains available. */ }
  };
  return {
    stop,
    play(text: string, report: (status: AudioStatus) => void) {
      stop();
      if (!environment) { report('unavailable'); return; }
      try {
        const utterance = environment.createUtterance(text);
        const voices = environment.synthesis.getVoices();
        const english = voices.find(voice => /^en(?:[-_]|$)/i.test(voice.lang));
        if (voices.length > 0 && !english) { report('unavailable'); return; }
        utterance.lang = english?.lang ?? 'en-US';
        if (english) utterance.voice = english;
        utterance.rate = 0.85;
        current = utterance;
        utterance.onstart = () => { if (current === utterance) report('speaking'); };
        utterance.onend = () => {
          if (current !== utterance) return;
          current = null; report('ready');
        };
        utterance.onerror = () => {
          if (current !== utterance) return;
          current = null; report('error');
        };
        report('starting');
        environment.synthesis.speak(utterance);
      } catch {
        stop(); report('error');
      }
    },
  };
}
