import { describe, expect, test } from 'vitest';
import { DAY_ONE_EXERCISES } from '../daily-verbs/day-one-content';
import { DAY_ONE_APPROVAL_POLICY, type SessionCommand, type SessionDefinition } from './session-contracts';
import {
  applySessionEvents, createLearningSession, getDifficultyEvidence,
  getLearningSessionReport, restoreLearningSession, SessionConflict,
} from './session-state';

const date = '2026-11-25T12:00:00.000Z';
function definition(kind: SessionDefinition['kind'] = 'assessment', count = 15): SessionDefinition {
  const common = {
    schemaVersion: 1 as const, id: 'stable-session', studentId: 'student-001', courseId: 'english', level: 'A1', createdAt: date,
    questions: DAY_ONE_EXERCISES.slice(0, count).map((e, position) => ({
      id: `q-${position}`, position, bank: { id: 'original', version: 'v1' },
      lesson: { id: 'lesson-1', dayNumber: 1, version: 'v1' }, contentVersion: 'v1',
      evaluatorVersion: 'existing-exercises-v1' as const, tense: e.tense,
      englishSentence: e.completedSentence, spanishSentence: e.spanishSentence,
      hints: [...e.hints] as [string, string, string], exercise: JSON.parse(JSON.stringify(e)),
    })),
  };
  return kind === 'assessment' ? {
    ...common, kind, assignmentId: 'assignment-001', attemptNumber: 1,
    lesson: { id: 'lesson-1', dayNumber: 1, version: 'v1' }, bank: { id: 'original', version: 'v1' },
    approvalPolicy: { ...DAY_ONE_APPROVAL_POLICY },
  } : { ...common, kind };
}
type State = ReturnType<typeof createLearningSession>;
function command(state: State, payload: SessionCommand['payload'], id = `event-${state.revision + 1}`): SessionCommand {
  return { id, sessionId: state.definition.id, sequence: state.revision + 1, occurredAt: date, payload };
}
function send(state: State, payload: SessionCommand['payload']): State {
  return applySessionEvents(state, { expectedRevision: state.revision, events: [command(state, payload)] }, date).session;
}
function current(state: State) { return state.definition.questions[state.currentQuestionIndex]; }
function answer(state: State, value = current(state).exercise.correctAnswer) {
  return send(state, { type: 'answer-submitted', questionId: current(state).id, answer: value });
}
function finish(state: State, independent = state.definition.questions.length): State {
  while (true) {
    const q = current(state);
    if (state.currentQuestionIndex >= independent) state = send(state, { type: 'hint-requested', questionId: q.id, hintNumber: 1 });
    state = answer(state);
    if (state.currentQuestionIndex === state.definition.questions.length - 1) break;
    state = send(state, { type: 'question-advanced', questionId: q.id });
  }
  return send(state, { type: 'session-completed' });
}

describe('Coordinación pura de sesiones y guardado parcial', () => {
  test('Conserva contenido, banco, orden y opciones sin depender de futuras ediciones', () => {
    const def = definition();
    const state = createLearningSession(def);
    const before = JSON.stringify(state);
    def.questions[0].englishSentence = 'Changed later.';
    def.questions[1].exercise.options![0].text = 'Changed option';
    def.questions.reverse();
    expect(JSON.stringify(state)).toBe(before);
    expect(Object.isFrozen(state.definition.questions[0].hints)).toBe(true);
    expect(restoreLearningSession(before)).toEqual(state);
  });

  test('No avanza ni finaliza una pregunta pendiente; una entrada vacía no cuenta', () => {
    const state = createLearningSession(definition());
    expect(() => answer(state, ' ')).toThrow();
    expect(() => send(state, { type: 'question-advanced', questionId: current(state).id })).toThrow();
    expect(() => send(state, { type: 'session-completed' })).toThrow();
    expect(getLearningSessionReport(state)).toMatchObject({ attempts: 0, errors: 0, approval: 'pending' });
  });

  test('Una respuesta incorrecta genera un único evento de error y un solo intento', () => {
    let state = createLearningSession(definition());
    state = answer(state, 'incorrect');
    state = answer(state, 'incorrect again');
    expect(state.events.map(e => e.outcome)).toEqual(['answer-error', 'answer-error']);
    state = answer(state);
    expect(getLearningSessionReport(state)).toMatchObject({ attempts: 3, errors: 2, independentAnswers: 1, firstTryCorrectAnswers: 0 });
    expect(() => answer(state)).toThrow();
  });

  test('Reenviar exactamente el mismo evento no duplica respuestas y confirma su ID', () => {
    const initial = createLearningSession(definition());
    const event = command(initial, { type: 'answer-submitted', questionId: current(initial).id, answer: current(initial).exercise.correctAnswer });
    const accepted = applySessionEvents(initial, { expectedRevision: 0, events: [event, event] }, date);
    expect(accepted.acknowledgedEventIds).toEqual([event.id]);
    expect(accepted.revision).toBe(1);
    const retry = applySessionEvents(accepted.session, { expectedRevision: 0, events: [JSON.parse(JSON.stringify(event))] }, date);
    expect(retry.session).toBe(accepted.session);
    expect(getLearningSessionReport(retry.session).attempts).toBe(1);
  });

  test('Un mismo ID con contenido distinto es un conflicto, no una sobrescritura', () => {
    const initial = createLearningSession(definition());
    const event = command(initial, { type: 'hint-requested', questionId: current(initial).id, hintNumber: 1 });
    const state = applySessionEvents(initial, { expectedRevision: 0, events: [event] }, date).session;
    expect(() => applySessionEvents(state, { expectedRevision: 0, events: [{ ...event, payload: { ...event.payload, type: 'solution-revealed', questionId: current(state).id } }] }, date))
      .toThrow('event-conflict');
  });

  test('Un lote con eventos confirmados y nuevos solo aplica los nuevos en su revisión actual', () => {
    const initial = createLearningSession(definition());
    const first = command(initial, { type: 'hint-requested', questionId: current(initial).id, hintNumber: 1 });
    const state = applySessionEvents(initial, { expectedRevision: 0, events: [first] }, date).session;
    const second = command(state, { type: 'hint-requested', questionId: current(state).id, hintNumber: 2 });
    expect(() => applySessionEvents(state, { expectedRevision: 0, events: [first, second] }, date)).toThrow('revision-conflict');
    const accepted = applySessionEvents(state, { expectedRevision: 1, events: [first, second] }, date);
    expect(accepted.acknowledgedEventIds).toEqual([first.id, second.id]);
    expect(accepted.session.questionStates[0].hintsUsed).toBe(2);
    expect(accepted.session.events).toHaveLength(2);
    expect(getLearningSessionReport(accepted.session).attempts).toBe(0);
  });

  test('El orden de propiedades JSON no convierte un reenvío en un evento diferente', () => {
    const initial = createLearningSession(definition());
    const event = command(initial, { type: 'hint-requested', questionId: current(initial).id, hintNumber: 1 });
    const state = applySessionEvents(initial, { expectedRevision: 0, events: [event] }, date).session;
    const reordered = { payload: { hintNumber: 1, questionId: current(initial).id, type: 'hint-requested' as const },
      occurredAt: event.occurredAt, sequence: event.sequence, sessionId: event.sessionId, id: event.id };
    expect(applySessionEvents(state, { expectedRevision: 0, events: [reordered] }, date).session).toBe(state);
  });

  test('Detecta dos dispositivos con revisiones distintas y conserva el estado original', () => {
    const initial = createLearningSession(definition());
    const state = send(initial, { type: 'hint-requested', questionId: current(initial).id, hintNumber: 1 });
    try {
      applySessionEvents(state, { expectedRevision: 0, events: [command(state, { type: 'hint-requested', questionId: current(state).id, hintNumber: 2 }, 'other-device')] }, date);
      throw new Error('Faltó detectar conflicto');
    } catch (error) {
      expect(error).toBeInstanceOf(SessionConflict);
      expect(error).toMatchObject({ code: 'revision-conflict', currentRevision: 1 });
    }
    expect(state.questionStates[0].hintsUsed).toBe(1);
  });

  test('Un lote fallido es atómico y rechaza huecos o sesiones ajenas', () => {
    const initial = createLearningSession(definition());
    const first = command(initial, { type: 'hint-requested', questionId: current(initial).id, hintNumber: 1 });
    const invalid = { ...first, id: 'event-gap', sequence: 3 };
    expect(() => applySessionEvents(initial, { expectedRevision: 0, events: [first, invalid] }, date)).toThrow('sequence-conflict');
    expect(initial.revision).toBe(0);
    expect(initial.questionStates[0].hintsUsed).toBe(0);
    expect(() => applySessionEvents(initial, { expectedRevision: 0, events: [{ ...first, sessionId: 'foreign' }] }, date)).toThrow();
    expect(() => send(initial, { type: 'answer-submitted', questionId: 'q-1', answer: 'go' })).toThrow();
  });

  test('Las tres pistas y la solución no añaden intentos ni errores ni avanzan automáticamente', () => {
    let state = createLearningSession(definition());
    const questionId = current(state).id;
    expect(() => send(state, { type: 'solution-revealed', questionId })).toThrow();
    expect(() => send(state, { type: 'hint-requested', questionId, hintNumber: 2 })).toThrow();
    for (let hintNumber = 1; hintNumber <= 3; hintNumber++) state = send(state, { type: 'hint-requested', questionId, hintNumber });
    expect(() => send(state, { type: 'hint-requested', questionId, hintNumber: 4 })).toThrow();
    state = send(state, { type: 'solution-revealed', questionId });
    expect(state.currentQuestionIndex).toBe(0);
    expect(getLearningSessionReport(state)).toMatchObject({ attempts: 0, errors: 0, hints: 3, revealedAnswers: 1, correctAnswers: 0, firstTryCorrectAnswers: 0 });
    expect(() => answer(state)).toThrow();
    state = send(state, { type: 'question-advanced', questionId });
    expect(state.currentQuestionIndex).toBe(1);
  });

  test('La transcripción es una ayuda separada y solo existe en escucha', () => {
    let state = createLearningSession(definition());
    expect(() => send(state, { type: 'transcript-requested', questionId: current(state).id })).toThrow();
    state = answer(state);
    state = send(state, { type: 'question-advanced', questionId: current(state).id });
    state = send(state, { type: 'transcript-requested', questionId: current(state).id });
    expect(() => send(state, { type: 'transcript-requested', questionId: current(state).id })).toThrow();
    state = answer(state);
    expect(getLearningSessionReport(state)).toMatchObject({ attempts: 2, transcriptions: 1, hints: 0, independentAnswers: 1, supportedAnswers: 1 });
  });

  test.each([11, 12, 15])('El Día 1 con %i independientes usa la política 12/15 de ese intento', independent => {
    const state = finish(createLearningSession(definition()), independent);
    expect(getLearningSessionReport(state)).toMatchObject({ totalQuestions: 15, finishedQuestions: 15, independentAnswers: independent,
      approval: independent >= 12 ? 'passed' : 'not-passed', masteryEffect: 'none' });
    expect(restoreLearningSession(JSON.stringify(state))).toEqual(state);
  });

  test('No agrega aciertos entre dos intentos fallidos', () => {
    const first = finish(createLearningSession(definition()), 11);
    const def = definition();
    if (def.kind !== 'assessment') throw new Error();
    def.id = 'second-attempt'; def.attemptNumber = 2;
    const second = finish(createLearningSession(def), 11);
    expect(getLearningSessionReport(first).approval).toBe('not-passed');
    expect(getLearningSessionReport(second)).toMatchObject({ independentAnswers: 11, approval: 'not-passed' });
  });

  test('Recupera una práctica interrumpida sin perder errores, pistas, transcripción ni orden', () => {
    let state = createLearningSession(definition());
    state = answer(state, 'wrong');
    state = send(state, { type: 'hint-requested', questionId: current(state).id, hintNumber: 1 });
    state = answer(state);
    state = send(state, { type: 'question-advanced', questionId: current(state).id });
    state = send(state, { type: 'transcript-requested', questionId: current(state).id });
    const restored = restoreLearningSession(JSON.stringify(state));
    expect(restored).toEqual(state);
    expect(getLearningSessionReport(answer(restored))).toMatchObject({ supportedAnswers: 2, errors: 1, attempts: 3, hints: 1, transcriptions: 1 });
    expect(restored.definition.questions).toEqual(state.definition.questions);
  });

  test('Rechaza puntos de recuperación con conteos, resultados o secuencias alterados', () => {
    const state = answer(createLearningSession(definition()), 'wrong');
    for (const alter of [
      (s: any) => { s.questionStates[0].errors = 0; },
      (s: any) => { s.events[0].outcome = 'answer-correct'; },
      (s: any) => { s.events[0].command.sequence = 2; },
    ]) {
      const snapshot = JSON.parse(JSON.stringify(state)); alter(snapshot);
      expect(() => restoreLearningSession(JSON.stringify(snapshot))).toThrow();
    }
  });

  test('Finalizar es explícito, idempotente por ID y bloquea escrituras posteriores', () => {
    const state = finish(createLearningSession(definition()));
    const last = state.events.at(-1)!;
    expect(applySessionEvents(state, { expectedRevision: state.revision - 1, events: [JSON.parse(JSON.stringify(last.command))] }, date).session).toBe(state);
    expect(() => send(state, { type: 'session-completed' })).toThrow();
    expect(() => answer(state)).toThrow();
    expect(state.completedAt).toBe(date);
  });

  test.each(['voluntary-review', 'scheduled-review'] as const)('Un %s no tiene aprobación de lección ni aplica una nueva regla de dominio', kind => {
    const assessment = finish(createLearningSession(definition()), 11);
    const before = JSON.stringify(assessment);
    const review = finish(createLearningSession(definition(kind, 2)));
    expect(getLearningSessionReport(review)).toMatchObject({ approval: 'not-applicable',
      masteryEffect: kind === 'voluntary-review' ? 'none' : 'pending-approval' });
    expect(JSON.stringify(assessment)).toBe(before);
    expect(getLearningSessionReport(assessment).approval).toBe('not-passed');
  });

  test('Clasifica evidencia por verbo y tiempo sin declarar superada una dificultad', () => {
    let state = createLearningSession(definition());
    state = answer(state, 'wrong');
    state = send(state, { type: 'hint-requested', questionId: current(state).id, hintNumber: 1 });
    state = answer(state);
    state = send(state, { type: 'question-advanced', questionId: current(state).id });
    state = send(state, { type: 'transcript-requested', questionId: current(state).id });
    expect(getDifficultyEvidence(state)).toEqual([
      { verbId: 'go', tense: 'present', questionIds: ['q-0'], errors: 1, hintsUsed: 1, transcriptions: 0, revealedSolutions: 0, resolutionPolicy: 'pending-approval' },
      { verbId: 'go', tense: 'past', questionIds: ['q-1'], errors: 0, hintsUsed: 0, transcriptions: 1, revealedSolutions: 0, resolutionPolicy: 'pending-approval' },
    ]);
  });

  test('Agrupa evidencia del mismo verbo y tiempo sin crear contadores de dominio', () => {
    const def = definition('voluntary-review', 2);
    def.questions[1].tense = def.questions[0].tense;
    let state = createLearningSession(def);
    state = answer(state, 'wrong');
    state = answer(state);
    state = send(state, { type: 'question-advanced', questionId: current(state).id });
    state = send(state, { type: 'transcript-requested', questionId: current(state).id });
    for (let hintNumber = 1; hintNumber <= 3; hintNumber++) state = send(state, { type: 'hint-requested', questionId: current(state).id, hintNumber });
    state = send(state, { type: 'solution-revealed', questionId: current(state).id });
    expect(getDifficultyEvidence(state)).toEqual([
      { verbId: 'go', tense: 'present', questionIds: ['q-0', 'q-1'], errors: 1, hintsUsed: 3, transcriptions: 1, revealedSolutions: 1, resolutionPolicy: 'pending-approval' },
    ]);
    expect(getLearningSessionReport(state)).toMatchObject({ masteryEffect: 'none', approval: 'not-applicable' });
  });
});
