import { describe, expect, test } from 'vitest';
import { DAY_ONE_EXERCISES } from '../daily-verbs/day-one-content';
import { DAY_ONE_ALTERNATIVE_BANKS } from '../daily-verbs/day-one-alternative-banks';
import { DAY_ONE_APPROVAL_POLICY, validateSessionDefinition, type SessionDefinition, type QuestionDefinition } from './session-contracts';

function definition(): SessionDefinition {
  return {
    schemaVersion: 1, id: 'session-001', studentId: 'student-001', courseId: 'english', level: 'A1',
    createdAt: '2026-11-25T12:00:00.000Z', kind: 'assessment', assignmentId: 'assignment-001', attemptNumber: 1,
    lesson: { id: 'lesson-1', version: 'v1', dayNumber: 1 }, bank: { id: 'original', version: 'v1' },
    approvalPolicy: { ...DAY_ONE_APPROVAL_POLICY },
    questions: DAY_ONE_EXERCISES.map((exercise, position) => ({
      id: `question-${position}`, position, bank: { id: 'original', version: 'v1' },
      lesson: { id: 'lesson-1', version: 'v1', dayNumber: 1 }, contentVersion: 'v1',
      evaluatorVersion: 'existing-exercises-v1', tense: exercise.tense,
      englishSentence: exercise.completedSentence, spanishSentence: exercise.spanishSentence,
      hints: [...exercise.hints], exercise: JSON.parse(JSON.stringify(exercise)),
    })),
  };
}

describe('Contratos genéricos de sesiones, preguntas y eventos', () => {
  test('Acepta el Día 1 con su contenido y política aprobados', () => {
    expect(() => validateSessionDefinition(definition())).not.toThrow();
  });

  test.each(['A', 'B', 'C'] as const)('Conserva banco y contenido alternativo %s', bank => {
    const def = definition();
    if (def.kind !== 'assessment') throw new Error();
    def.bank.id = bank;
    def.questions = DAY_ONE_ALTERNATIVE_BANKS[bank].map((exercise, position) => ({
      ...def.questions[position], bank: { ...def.bank }, tense: exercise.tense,
      englishSentence: exercise.completedSentence, spanishSentence: exercise.spanishSentence,
      hints: [...exercise.hints], exercise: JSON.parse(JSON.stringify(exercise)),
    }));
    expect(() => validateSessionDefinition(def)).not.toThrow();
  });

  test('Admite otros días, niveles, cantidades y referencias sin una estructura exclusiva del Día 1', () => {
    const def = definition();
    if (def.kind !== 'assessment') throw new Error();
    def.level = 'B2'; def.lesson = { id: 'lesson-40', dayNumber: 40, version: 'v3' };
    def.questions = def.questions.slice(0, 2).map(q => ({ ...q, lesson: { ...def.lesson }, tense: 'present-perfect' }));
    def.approvalPolicy = { version: 'future-approved-policy', questionCount: 2, independentRequired: 2 };
    expect(() => validateSessionDefinition(def)).not.toThrow();
  });

  test('Un repaso puede contener varios días y bancos sin número de intento oficial', () => {
    const source = definition();
    const review: SessionDefinition = {
      schemaVersion: 1, id: 'review-001', studentId: source.studentId, courseId: source.courseId,
      level: 'A1', createdAt: source.createdAt, kind: 'voluntary-review',
      questions: source.questions.slice(0, 2),
    };
    review.questions[1].bank = { id: 'A', version: 'v2' };
    review.questions[1].lesson = { id: 'lesson-2', dayNumber: 2, version: 'v1' };
    expect(() => validateSessionDefinition(review)).not.toThrow();
    expect(() => validateSessionDefinition({ ...review, attemptNumber: 1 } as unknown as SessionDefinition)).toThrow();
    expect(() => validateSessionDefinition({ ...review, approvalPolicy: DAY_ONE_APPROVAL_POLICY } as unknown as SessionDefinition)).toThrow();
  });

  test('Rechaza fechas imposibles, identificadores vacíos y versiones de contrato desconocidas', () => {
    for (const createdAt of ['2026-02-30T12:00:00.000Z', 'yesterday', '']) {
      expect(() => validateSessionDefinition({ ...definition(), createdAt })).toThrow();
    }
    expect(() => validateSessionDefinition({ ...definition(), id: ' ' })).toThrow();
    expect(() => validateSessionDefinition({ ...definition(), schemaVersion: 2 } as unknown as SessionDefinition)).toThrow();
  });

  test('Rechaza preguntas duplicadas, orden inconsistente y contenido fuera del banco o día', () => {
    const duplicate = definition(); duplicate.questions[1].id = duplicate.questions[0].id;
    expect(() => validateSessionDefinition(duplicate)).toThrow();
    for (const change of [
      (q: QuestionDefinition) => { q.position = 10; },
      (q: QuestionDefinition) => { q.bank.version = 'other'; },
      (q: QuestionDefinition) => { q.lesson.dayNumber = 2; },
      (q: QuestionDefinition) => { q.hints = [] as unknown as QuestionDefinition['hints']; },
    ]) {
      const def = definition(); change(def.questions[0]);
      expect(() => validateSessionDefinition(def)).toThrow();
    }
  });

  test('No cambia silenciosamente la política de 12 de 15 ni admite un intento cero', () => {
    const def = definition();
    if (def.kind !== 'assessment') throw new Error();
    def.approvalPolicy.independentRequired = 11;
    expect(() => validateSessionDefinition(def)).toThrow();
    def.approvalPolicy = { ...DAY_ONE_APPROVAL_POLICY }; def.attemptNumber = 0;
    expect(() => validateSessionDefinition(def)).toThrow();
  });

  test('Reutiliza las validaciones existentes de opciones y oraciones completas', () => {
    const def = definition();
    def.questions[0].exercise.correctAnswer = 'go';
    expect(() => validateSessionDefinition(def)).toThrow();
    const options = definition();
    const exercise = options.questions.find(q => q.exercise.options)?.exercise;
    if (!exercise?.options) throw new Error();
    exercise.options[1].text = exercise.options[0].text;
    expect(() => validateSessionDefinition(options)).toThrow();
  });
});
