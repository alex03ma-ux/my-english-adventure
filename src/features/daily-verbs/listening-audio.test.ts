import { describe, expect, test, vi } from 'vitest';
import { createListeningAudio, type ListeningVoiceEnvironment } from './listening-audio';

function fakeVoice(lang: string) { return { lang } as SpeechSynthesisVoice; }
function environment() {
  const synthesis = {
    getVoices: vi.fn((): SpeechSynthesisVoice[] => [fakeVoice('en-US')]),
    speak: vi.fn(), cancel: vi.fn(),
  };
  const utterances: SpeechSynthesisUtterance[] = [];
  const env: ListeningVoiceEnvironment = {
    synthesis,
    createUtterance: text => {
      const utterance = { text } as SpeechSynthesisUtterance;
      utterances.push(utterance); return utterance;
    },
  };
  return { env, synthesis, utterances };
}

describe('Voz del navegador sin dependencias ni reproducción automática', () => {
  test('Crear el adaptador no reproduce; Escuchar usa inglés y la oración exacta', () => {
    const { env, synthesis, utterances } = environment();
    const audio = createListeningAudio(env); const status = vi.fn();
    expect(synthesis.speak).not.toHaveBeenCalled();
    audio.play('I went to school yesterday.', status);
    expect(utterances[0].text).toBe('I went to school yesterday.');
    expect(utterances[0].lang).toBe('en-US');
    expect(utterances[0].rate).toBe(0.85);
    expect(status).toHaveBeenLastCalledWith('starting');
    utterances[0].onstart?.({} as SpeechSynthesisEvent);
    expect(status).toHaveBeenLastCalledWith('speaking');
    utterances[0].onend?.({} as SpeechSynthesisEvent);
    expect(status).toHaveBeenLastCalledWith('ready');
  });
  test('Se puede repetir y detener; eventos de reproducciones viejas no afectan la actual', () => {
    const { env, synthesis, utterances } = environment();
    const audio = createListeningAudio(env); const status = vi.fn();
    audio.play('First.', status);
    const staleError = utterances[0].onerror;
    audio.play('Second.', status);
    expect(synthesis.cancel).toHaveBeenCalledTimes(1);
    const count = status.mock.calls.length;
    staleError?.call(utterances[0], {} as SpeechSynthesisErrorEvent);
    expect(status).toHaveBeenCalledTimes(count);
    audio.stop(); audio.stop();
    expect(synthesis.cancel).toHaveBeenCalledTimes(2);
    expect(utterances[1].onerror).toBeNull();
  });
  test('Sin API o sin voz inglesa informa indisponibilidad sin simular audio', () => {
    const status = vi.fn(); createListeningAudio(null).play('Text.', status);
    expect(status).toHaveBeenLastCalledWith('unavailable');
    const { env, synthesis } = environment();
    synthesis.getVoices.mockReturnValue([fakeVoice('es-ES')]);
    createListeningAudio(env).play('Text.', status);
    expect(status).toHaveBeenLastCalledWith('unavailable');
    expect(synthesis.speak).not.toHaveBeenCalled();
  });
  test('Voces cargadas tarde se descubren al reintentar sin bloquear la sesión', () => {
    const { env, synthesis, utterances } = environment();
    synthesis.getVoices.mockReturnValue([]);
    const audio = createListeningAudio(env); const status = vi.fn();
    audio.play('Text.', status);
    expect(utterances[0].lang).toBe('en-US');
    synthesis.getVoices.mockReturnValue([fakeVoice('en-GB')]);
    audio.play('Text.', status);
    expect(utterances[1].lang).toBe('en-GB');
    expect(synthesis.getVoices).toHaveBeenCalledTimes(2);
  });
  test('Errores síncronos y asíncronos permiten reintentar; cancelar tampoco lanza errores', () => {
    const { env, synthesis, utterances } = environment();
    const audio = createListeningAudio(env); const status = vi.fn();
    synthesis.speak.mockImplementationOnce(() => { throw new Error('Blocked'); });
    audio.play('Text.', status);
    expect(status).toHaveBeenLastCalledWith('error');
    audio.play('Text.', status);
    utterances[1].onerror?.({} as SpeechSynthesisErrorEvent);
    expect(status).toHaveBeenLastCalledWith('error');
    audio.play('Text.', status);
    synthesis.cancel.mockImplementationOnce(() => { throw new Error('Unavailable'); });
    expect(() => audio.stop()).not.toThrow();
  });
});
