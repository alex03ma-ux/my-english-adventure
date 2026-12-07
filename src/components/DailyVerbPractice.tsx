import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import AppButton from './AppButton';
import { theme } from '../theme/theme';
import { DAY_ONE_LESSON, getDayOneFeedback, TENSE_LABELS } from '../features/daily-verbs/day-one-content';
import {
  advanceDayOneSession, getDayOneSummary,
  MAX_HINTS, requestDayOneHint, revealDayOneAnswer, revealListeningTranscript,
  submitDayOneAnswer, TEMPORARY_PROGRESS_NOTICE,
} from '../features/daily-verbs/day-one-session';
import { createListeningAudio, type AudioStatus } from '../features/daily-verbs/listening-audio';
import { advancePracticeSession, getPracticeSummary, type DayOneSession } from '../features/daily-verbs/day-one-session';
import { createDayOneAttempt, getDayOneAttemptResult, getDayOneBankExercises, retryDayOneAttempt, type DayOneBank } from '../features/daily-verbs/day-one-attempts';
import { temporaryReviewCenter } from '../features/daily-verbs/review-center';

type Props = { reviewSession?: DayOneSession; reviewBank?: DayOneBank; onExitReview?: () => void };

// Shared rendering and keyboard/audio controls; assessment and voluntary review
// keep separate state and only assessments publish completed result snapshots.
export default function DailyVerbPractice({ reviewSession, reviewBank, onExitReview }: Props) {
  const { width } = useWindowDimensions();
  const compact = width < 600;
  const styles = compact ? { ...baseStyles, ...compactStyles } : baseStyles;
  const [studying, setStudying] = useState(!reviewSession);
  const [verbIndex, setVerbIndex] = useState(0);
  const [attempt, setAttempt] = useState(createDayOneAttempt);
  const originalSession = attempt.session;
  const [reinforcement, setReinforcement] = useState<DayOneSession | null>(reviewSession ?? null);
  const session = reinforcement ?? originalSession;
  const setSession = (update: (previous: DayOneSession) => DayOneSession) => {
    if (reinforcement) setReinforcement(previous => previous ? update(previous) : previous);
    else setAttempt(previous => ({ ...previous, session: update(previous.session) }));
  };
  const [selection, setSelection] = useState<{ exerciseId: string; optionId: string } | null>(null);
  const [written, setWritten] = useState<{ exerciseId: string; text: string } | null>(null);
  const [hintHistoryId, setHintHistoryId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [keyboardScrollInset, setKeyboardScrollInset] = useState(0);
  const [inputFocused, setInputFocused] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const inputHasFocus = useRef(false);
  const webViewportBaseline = useRef<{ width: number; height: number } | null>(null);
  const scroll = useRef<ScrollView>(null);
  const scrollViewport = useRef<View>(null);
  const input = useRef<TextInput>(null);
  const inputArea = useRef<View>(null);
  const responseArea = useRef<View>(null);
  const scrollY = useRef(0);
  const visibilityTarget = useRef<'input' | 'response' | null>(null);
  const scrollFrame = useRef<number | null>(null);
  const ensureWritingVisible = useCallback(() => {
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      const target = visibilityTarget.current === 'input' ? inputArea.current :
        visibilityTarget.current === 'response' ? responseArea.current : null;
      const viewport = scroll.current;
      if (!target || !viewport || !scrollViewport.current) return;
      scrollViewport.current.measureInWindow((_x, viewportY, _width, viewportHeight) => {
        target.measureInWindow((_tx, targetY, _tw, targetHeight) => {
          if (!visibilityTarget.current) return;
          // Measure the resized viewport first. Add scroll space only for the
          // remaining overlap, so an already resized window is not compensated twice.
          const browserViewport = Platform.OS === 'web' ? window.visualViewport : null;
          const keyboardTop = Platform.OS !== 'web' ? Keyboard.metrics()?.screenY : undefined;
          const visibleBottom = Math.min(viewportY + viewportHeight,
            keyboardTop ?? Infinity,
            browserViewport ? browserViewport.offsetTop + browserViewport.height : Infinity);
          setKeyboardScrollInset(Math.max(0, viewportY + viewportHeight - visibleBottom));
          const bottom = visibleBottom - 12;
          const top = Math.max(viewportY, browserViewport?.offsetTop ?? viewportY) + 12;
          if (bottom <= top) return;
          const delta = targetHeight > bottom - top || targetY < top
            ? targetY - top : Math.max(0, targetY + targetHeight - bottom);
          if (Math.abs(delta) > 1) viewport.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true });
        });
      });
    });
  }, []);
  const dismissWritingKeyboard = useCallback(() => {
    visibilityTarget.current = null;
    setKeyboardScrollInset(0);
    input.current?.blur();
    Keyboard.dismiss();
  }, []);
  const syncWebKeyboard = useCallback(() => {
    if (Platform.OS !== 'web' || !window.visualViewport) return;
    const viewport = window.visualViewport;
    const height = viewport.height * viewport.scale;
    const width = window.innerWidth;
    const baseline = webViewportBaseline.current;
    if (!baseline || baseline.width !== width || !inputHasFocus.current) {
      webViewportBaseline.current = { width, height };
    }
    // Safari has no standard keyboard visibility event. A focused input plus
    // a substantial visual viewport reduction is evidence of the soft keyboard.
    const visible = inputHasFocus.current && !!baseline && baseline.width === width && baseline.height - height > 80;
    setKeyboardVisible(visible);
    if (!visible) setKeyboardScrollInset(0);
    ensureWritingVisible();
  }, [ensureWritingVisible]);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => {
      setKeyboardVisible(inputHasFocus.current); ensureWritingVisible();
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false); setKeyboardScrollInset(0); visibilityTarget.current = null;
    });
    const browserViewport = Platform.OS === 'web' ? window.visualViewport : null;
    syncWebKeyboard();
    browserViewport?.addEventListener('resize', syncWebKeyboard);
    browserViewport?.addEventListener('scroll', syncWebKeyboard);
    return () => {
      shown.remove();
      hidden.remove();
      browserViewport?.removeEventListener('resize', syncWebKeyboard);
      browserViewport?.removeEventListener('scroll', syncWebKeyboard);
      visibilityTarget.current = null;
      if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    };
  }, [ensureWritingVisible, syncWebKeyboard]);
  const audio = useRef<ReturnType<typeof createListeningAudio> | null>(null);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>('ready');
  const reset = useCallback(() => {
    setStudying(!reviewSession); setVerbIndex(0);
    if (!reviewSession) setAttempt(createDayOneAttempt());
    setReinforcement(reviewSession ?? null); setSelection(null); setWritten(null);
    setHintHistoryId(null); setDetailsOpen(false);
  }, [reviewSession]);
  // Re-entering this route starts fresh, even if a navigator kept it mounted.
  useFocusEffect(useCallback(() => {
    reset();
    return () => audio.current?.stop();
  }, [reset]));
  useEffect(() => {
    audio.current = createListeningAudio();
    const stop = () => audio.current?.stop();
    const visibility = () => { if (document.hidden) stop(); };
    if (Platform.OS === 'web') {
      window.addEventListener('pagehide', stop);
      document.addEventListener('visibilitychange', visibility);
    }
    return () => {
      stop();
      if (Platform.OS === 'web') {
        window.removeEventListener('pagehide', stop);
        document.removeEventListener('visibilitychange', visibility);
      }
    };
  }, []);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [studying, verbIndex, session.currentIndex, session.phase, session.lessonId]);

  const verb = DAY_ONE_LESSON.verbs[verbIndex];
  const exercise = session.exercises[session.currentIndex];
  const exerciseContent = getDayOneBankExercises(reviewBank ?? attempt.bank).find(item => item.id === exercise.id)!;
  const solved = session.solvedExerciseIds.includes(exercise.id);
  const revealed = session.revealedExerciseIds.includes(exercise.id);
  const finished = solved || revealed;
  const hintsUsed = session.hintCounts[exercise.id] ?? 0;
  const attempts = session.attempts.filter(attempt => attempt.exerciseId === exercise.id);
  const feedback = attempts.at(-1);
  const bilingualFeedback = revealed || feedback ? getDayOneFeedback(exerciseContent, revealed || !!feedback?.isCorrect) : null;
  const summary = reinforcement ? getPracticeSummary(session) : getDayOneSummary(session);
  const attemptResult = getDayOneAttemptResult(attempt);
  useEffect(() => {
    if (!reviewSession) temporaryReviewCenter.publish(attempt);
  }, [attempt, reviewSession]);
  const exitReview = () => {
    dismissWritingKeyboard(); audio.current?.stop(); setAudioStatus('ready');
    onExitReview?.();
  };
  const selectedOption = selection?.exerciseId === exercise.id ? selection.optionId : null;
  const writing = exercise.type === 'translation';
  const showCloseKeyboard = writing && !finished && inputFocused && keyboardVisible;
  const listening = exercise.type === 'listening';
  const transcriptVisible = session.transcriptExerciseIds.includes(exercise.id);
  useEffect(() => {
    audio.current?.stop(); setAudioStatus('ready');
    return () => audio.current?.stop();
  }, [exercise.id, studying, session.phase]);
  const writtenText = written?.exerciseId === exercise.id ? written.text : '';
  const answer = writing ? writtenText : selectedOption;
  useEffect(() => {
    if (writing && !studying && (attempts.length > 0 || hintsUsed > 0 || revealed)) {
      visibilityTarget.current = 'response';
      ensureWritingVisible();
    }
  }, [writing, studying, exercise.id, attempts.length, hintsUsed, revealed, ensureWritingVisible]);
  useEffect(() => { visibilityTarget.current = null; setKeyboardScrollInset(0); }, [exercise.id, studying]);

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View ref={scrollViewport} collapsable={false} style={{ flex: 1 }} onLayout={ensureWritingVisible}>
      <ScrollView ref={scroll} contentContainerStyle={[styles.scroll, { paddingBottom: (compact ? 10 : 16) + keyboardScrollInset }]} keyboardShouldPersistTaps="handled"
        onScroll={event => { scrollY.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16}
        onLayout={ensureWritingVisible} onContentSizeChange={ensureWritingVisible}>
        <View style={styles.page}>
          {(!compact || studying || summary) && <Text style={styles.eyebrow}>MY ENGLISH ADVENTURE · PRÁCTICA LOCAL</Text>}
          <Text accessibilityRole="header" style={styles.title}>{reinforcement ? 'Practicar mis dificultades' : 'Día 1 · Cinco verbos'}</Text>
          {!reinforcement && !studying && <Text style={styles.caption}>Intento {attempt.number} · Banco {attempt.bank}</Text>}
          {reinforcement && <>
            <Text style={styles.body}>Refuerzo local de las preguntas que necesitaron apoyo o tuvieron errores. No modifica el resultado del Día 1, el dominio ni las cinco sesiones oficiales.</Text>
            <AppButton label="Volver al Centro de repaso" variant="secondary" onPress={exitReview} />
          </>}
          <View style={styles.notice}><Text style={compact ? styles.caption : styles.body}>{compact && !studying && !summary
            ? 'Práctica temporal: se pierde al salir o recargar.' : TEMPORARY_PROGRESS_NOTICE}</Text></View>
          {studying ? (
            <View style={styles.card}>
              <Text style={styles.caption}>ESTUDIO · VERBO {verbIndex + 1} DE 5</Text>
              <Text accessibilityRole="header" style={styles.heading}>{verb.baseForm} — {verb.translation}</Text>
              <Text style={styles.body}>Lee los cinco verbos antes de practicar. Usaremos I (yo) en los tres tiempos.</Text>
              {verb.examples.map(example => (
                <View key={example.id} style={styles.example}>
                  <Text style={styles.tense}>{TENSE_LABELS[example.tense]} · {verb.forms.find(f => f.tense === example.tense)?.text}</Text>
                  <Text style={styles.english}>{example.english}</Text>
                  <Text style={styles.body}>{example.spanish}</Text>
                </View>
              ))}
              <View style={styles.actions}>
                {verbIndex > 0 && <AppButton label="Verbo anterior" variant="secondary"
                  onPress={() => setVerbIndex(index => Math.max(0, index - 1))} />}
                {verbIndex < DAY_ONE_LESSON.verbs.length - 1 ? (
                  <AppButton label="Siguiente verbo" onPress={() => setVerbIndex(index => Math.min(4, index + 1))} />
                ) : (
                  <AppButton label="Comenzar las 15 preguntas" onPress={() => setStudying(false)} />
                )}
              </View>
            </View>
          ) : summary ? (
            <View style={styles.card}>
              <Text accessibilityRole="header" style={styles.heading}>¡Práctica terminada!</Text>
              <Text style={styles.body}>{reinforcement ? 'Terminaste este refuerzo local. El resultado original del Día 1 permanece intacto.' : 'Terminaste la práctica de los cinco verbos. Este resultado es temporal: no modifica tu dominio ni desbloquea el Día 2.'}</Text>
              {!reinforcement && attemptResult && <View accessibilityLiveRegion="polite" style={styles.notice}>
                <Text style={styles.english}>Intento {attempt.number} · Banco {attempt.bank}: {attemptResult.independentAnswers}/15 independientes ({Math.round(attemptResult.percentage)} %)</Text>
                <Text style={styles.body}>{attemptResult.reachedTarget ? '¡Alcanzaste el 80 % de respuestas independientes!' : 'Todavía no alcanzaste el 80 %. Necesitas 12 de 15 respuestas independientes en un mismo intento.'}</Text>
                <Text style={styles.caption}>El resultado no se suma a otros intentos y todavía no desbloquea el Día 2.</Text>
              </View>}
              {!reinforcement && attempt.history.length > 0 && <View style={styles.example}>
                <Text style={styles.tense}>Intentos anteriores de esta sesión</Text>
                {attempt.history.map(result => <Text key={result.number} style={styles.body}>
                  Intento {result.number} · Banco {result.bank}: {result.independentAnswers}/15 independientes ({Math.round(result.percentage)} %) · {result.reachedTarget ? 'Meta alcanzada' : 'Meta no alcanzada'}
                </Text>)}
              </View>}
              <View style={styles.example}>
                <Text style={styles.english}>Preguntas finalizadas: {summary.finishedQuestions} de {summary.totalQuestions}</Text>
                <Text style={styles.body}><Text style={styles.english}>{summary.independentAnswers}</Text> · Resueltas independientemente, sin pistas ni transcripción</Text>
                <Text style={styles.body}><Text style={styles.english}>{summary.hintedAnswers + summary.transcriptOnlyAnswers}</Text> · Resueltas con apoyo (pistas o transcripción)</Text>
                <Text style={styles.body}><Text style={styles.english}>{summary.revealedAnswers}</Text> · Finalizadas con solución revelada</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityState={{ expanded: detailsOpen }}
                onPress={() => setDetailsOpen(open => !open)} style={styles.option}>
                <Text style={styles.body}>Ver detalles de mi práctica {detailsOpen ? '▴' : '▾'}</Text>
              </Pressable>
              {detailsOpen && <View style={styles.example}>
                <Text style={styles.body}>Aciertos: {summary.correctAnswers}</Text>
                <Text style={styles.body}>Resueltas con pistas: {summary.hintedAnswers}</Text>
                <Text style={styles.body}>Con transcripción, sin pistas: {summary.transcriptOnlyAnswers}</Text>
                <Text style={styles.body}>Total de pistas utilizadas: {summary.totalHints}</Text>
                <Text style={styles.body}>Aciertos en la primera comprobación (pueden incluir ayudas): {summary.firstTryCorrectAnswers}</Text>
                <Text style={styles.body}>Errores: {summary.incorrectAttempts}</Text>
                <Text style={styles.body}>Comprobaciones totales: {summary.totalAttempts}</Text>
                <Text style={styles.body}>Escuchas realizadas como lectura alternativa: {summary.readingAlternatives}</Text>
              </View>}
              <Text style={styles.body}>¡Cada práctica te ayuda a aprender! Repite para intentar resolver más preguntas sin pistas ni transcripción.</Text>
              {!reinforcement && attemptResult && !attemptResult.reachedTarget && <AppButton label="Volver a intentar el Día 1" onPress={() => {
                dismissWritingKeyboard(); audio.current?.stop(); setAudioStatus('ready');
                setSelection(null); setWritten(null); setHintHistoryId(null); setDetailsOpen(false);
                setAttempt(previous => retryDayOneAttempt(previous));
              }} />}
              {!reinforcement && attemptResult?.reachedTarget && <AppButton label="Volver a estudiar y practicar" onPress={reset} />}
              {!reinforcement && <AppButton label="Volver al inicio" variant="secondary" onPress={() => router.push('/')} />}
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.caption}>PREGUNTA {session.currentIndex + 1} DE {session.exercises.length} · {listening ? 'ESCUCHA' : writing ? 'ESCRITURA' : 'SELECCIÓN'}</Text>
              {listening ? (
                <View style={styles.options}>
                  <Text accessibilityRole="header" style={styles.heading}>Escucha y elige la oración con el mismo significado</Text>
                  <AppButton label="Escuchar" onPress={() => audio.current?.play(exerciseContent.completedSentence, setAudioStatus)} />
                  <Text accessibilityLiveRegion="polite" style={styles.body}>
                    {audioStatus === 'unavailable' ? 'No hay voz inglesa disponible aquí. Puedes volver a intentar o usar la transcripción.' :
                      audioStatus === 'error' ? 'No se pudo reproducir. Puedes reintentar o usar la transcripción.' :
                      audioStatus === 'speaking' ? 'Reproduciendo… Puedes repetir sin penalización.' :
                      audioStatus === 'starting' ? 'Solicitando reproducción. Si no oyes nada, usa la transcripción o vuelve a intentar.' :
                      'Puedes escuchar cuantas veces necesites, sin penalización.'}
                  </Text>
                  {!transcriptVisible && !finished && <AppButton label="No puedo escuchar: mostrar transcripción" variant="secondary"
                    onPress={() => {
                      audio.current?.stop(); setAudioStatus('ready');
                      setSession(previous => revealListeningTranscript(previous, exercise.id));
                    }} />}
                  {transcriptVisible && !finished && <View style={styles.notice}>
                    <Text style={styles.body}>Lectura alternativa · Sin penalización</Text>
                    <Text style={styles.english}>{exerciseContent.completedSentence}</Text>
                  </View>}
                </View>
              ) : <>
                <Text style={styles.body}>{writing ? 'Traduce esta oración al inglés.' : 'Elige la forma que completa la frase.'}</Text>
                <Text accessibilityRole="header" style={styles.heading}>{exercise.question}</Text>
              </>}
              {writing ? (
                <View ref={inputArea} collapsable={false} style={styles.options}>
                  <Text style={styles.body}>Escribe la oración completa en inglés.</Text>
                  {!compact && <Text style={styles.body}>Tu respuesta en inglés</Text>}
                  <TextInput ref={input} key={exercise.id} accessibilityLabel="Oración completa en inglés"
                    value={writtenText} editable={!finished} autoCapitalize="none" autoCorrect={false}
                    spellCheck={false} textContentType="none" style={[styles.option, styles.english]}
                    onFocus={() => {
                      inputHasFocus.current = true; setInputFocused(true);
                      visibilityTarget.current = 'input';
                      if (Platform.OS === 'web') syncWebKeyboard();
                      else setKeyboardVisible(Keyboard.isVisible());
                      ensureWritingVisible();
                    }}
                    onBlur={() => {
                      inputHasFocus.current = false; setInputFocused(false); setKeyboardVisible(false);
                      setKeyboardScrollInset(0); visibilityTarget.current = null;
                    }}
                    onChangeText={text => setWritten({ exerciseId: exercise.id, text })} />
                  {!finished && !answer?.trim() && <Text accessibilityLiveRegion="polite" style={styles.body}>Escribe una respuesta para comprobarla.</Text>}
                  {!compact && showCloseKeyboard && <AppButton label="Cerrar teclado" variant="secondary" onPress={dismissWritingKeyboard} />}
                </View>
              ) : <View accessibilityRole="radiogroup" accessibilityLabel={listening ? 'Oraciones en inglés' : 'Opciones de respuesta'} style={styles.options}>
                {exercise.options!.map(option => (
                  <Pressable key={option.id} accessibilityRole="radio" disabled={finished}
                    accessibilityState={{ checked: selectedOption === option.id, disabled: finished }}
                    onPress={() => setSelection({ exerciseId: exercise.id, optionId: option.id })}
                    style={({ pressed }) => [styles.option, selectedOption === option.id && styles.selected, pressed && styles.pressed]}>
                    <Text style={styles.english}>{selectedOption === option.id ? '● ' : '○ '}{option.text}</Text>
                  </Pressable>
                ))}
              </View>}
              <Text style={compact ? styles.caption : styles.body}>{compact
                ? `Intentos: ${attempts.length} · Finalizadas: ${session.solvedExerciseIds.length + session.revealedExerciseIds.length}/${session.exercises.length}`
                : `Intentos en esta pregunta: ${attempts.length} · Finalizadas: ${session.solvedExerciseIds.length + session.revealedExerciseIds.length}/${session.exercises.length}`}</Text>
              <View ref={responseArea} collapsable={false} style={{ gap: compact ? 10 : 20 }}
                onLayout={() => { if (writing && visibilityTarget.current === 'response') ensureWritingVisible(); }}>
              <View style={styles.options}>
                <Text style={styles.caption}>Pistas utilizadas: {hintsUsed}/{MAX_HINTS}</Text>
                {hintsUsed > 0 && <View accessibilityLiveRegion="polite" style={styles.example}>
                  <Text style={styles.tense}>Pista {hintsUsed}</Text>
                  <Text style={styles.body}>{exerciseContent.hints[hintsUsed - 1]}</Text>
                </View>}
                {hintsUsed > 1 && <Pressable accessibilityRole="button"
                  accessibilityState={{ expanded: hintHistoryId === exercise.id }}
                  style={styles.option} onPress={() => setHintHistoryId(id => id === exercise.id ? null : exercise.id)}>
                  <Text style={styles.body}>{hintHistoryId === exercise.id ? 'Ocultar pistas anteriores ▴' : 'Ver pistas anteriores ▾'}</Text>
                </Pressable>}
                {hintsUsed > 1 && hintHistoryId === exercise.id && <View style={styles.options}>
                  {exerciseContent.hints.slice(0, hintsUsed - 1).map((hint, index) => (
                    <Text key={index} style={styles.body}>Pista {index + 1}: {hint}</Text>
                  ))}
                </View>}
                {!finished && (hintsUsed < MAX_HINTS ? (
                  <AppButton label="Pedir pista" variant="secondary"
                    onPress={() => {
                      setHintHistoryId(null);
                      setSession(previous => requestDayOneHint(previous, exercise.id));
                    }} />
                ) : (
                  <AppButton label="Ver respuesta y continuar" variant="secondary" onPress={() => {
                    if (writing) dismissWritingKeyboard();
                    audio.current?.stop();
                    setSession(previous => revealDayOneAnswer(previous, exercise.id));
                  }} />
                ))}
              </View>
              {(feedback || revealed) && (
                <View accessibilityLiveRegion="polite" style={[styles.feedback, revealed ? styles.incorrect : feedback?.isCorrect ? styles.correct : styles.incorrect]}>
                  <Text style={styles.english}>{revealed ? 'Solución revelada. Aprende de la explicación y pulsa Siguiente pregunta. No cuenta como acierto.' : bilingualFeedback?.message}</Text>
                  {bilingualFeedback?.correct && (
                    <>
                      <Text style={styles.english}>
                        {bilingualFeedback.before}<Text style={styles.answer}>{bilingualFeedback.answer}</Text>{bilingualFeedback.after}
                      </Text>
                      <Text style={styles.body}>{bilingualFeedback.spanish}</Text>
                      <Text style={styles.body}>{exercise.explanation}</Text>
                      {revealed && exercise.options && <Text style={styles.body}>Opción correcta: {exercise.options.find(o => o.id === exercise.correctAnswer)?.text}</Text>}
                    </>
                  )}
                </View>
              )}
              {(finished || !!answer?.trim() || (compact && showCloseKeyboard)) && <View style={compact && writing ? compactStyles.writingActions : undefined}>
              {compact && showCloseKeyboard && <View style={compactStyles.writingAction}>
                <AppButton label="Cerrar teclado" variant="secondary" onPress={dismissWritingKeyboard} />
              </View>}
              {(finished || !!answer?.trim()) && <View style={compact && writing ? compactStyles.writingAction : undefined}>
              {finished ? (
                <AppButton label={session.currentIndex === session.exercises.length - 1 ? 'Ver resumen' : 'Siguiente pregunta'}
                  onPress={() => {
                    if (writing) dismissWritingKeyboard();
                    audio.current?.stop();
                    setSession(previous => reinforcement ? advancePracticeSession(previous, exercise.id) : advanceDayOneSession(previous, exercise.id));
                    setSelection(null);
                    setWritten(null);
                  }} />
              ) : answer?.trim() ? (
                <AppButton label="Comprobar respuesta" onPress={() => {
                  setSession(previous => submitDayOneAnswer(previous, exercise.id, answer));
                }} />
              ) : null}
              </View>}
              </View>}
              {!writing && !finished && !answer?.trim() && <Text style={styles.body}>Selecciona una opción para comprobar tu respuesta.</Text>}
              </View>
            </View>
          )}
        </View>
      </ScrollView>
      </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const baseStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flexGrow: 1, padding: 16, alignItems: 'center' },
  page: { width: '100%', maxWidth: 860, gap: 18, paddingVertical: 12 },
  eyebrow: { color: theme.colors.purple, fontSize: 16, fontWeight: '800' },
  title: { color: theme.colors.navy, fontSize: 32, fontWeight: '800' },
  notice: { backgroundColor: '#FFF3BF', borderRadius: 16, padding: 16 },
  card: { backgroundColor: theme.colors.white, borderRadius: theme.radii.card, padding: 20, gap: 20, borderWidth: 1, borderColor: theme.colors.border },
  caption: { color: theme.colors.purple, fontSize: 16, fontWeight: '800' },
  heading: { color: theme.colors.navy, fontSize: 28, fontWeight: '800' },
  body: { color: theme.colors.navy, fontSize: 18, lineHeight: 28 },
  english: { color: theme.colors.navy, fontSize: 21, fontWeight: '700' },
  answer: { color: theme.colors.purple, fontWeight: '900', textDecorationLine: 'underline' },
  tense: { color: theme.colors.purple, fontSize: 18, fontWeight: '800' },
  example: { padding: 16, gap: 10, borderRadius: 16, backgroundColor: theme.colors.lavender },
  actions: { gap: 12 },
  options: { gap: 12 },
  option: { borderWidth: 2, borderColor: theme.colors.border, borderRadius: 16, padding: 16, minHeight: 56 },
  selected: { borderColor: theme.colors.purple, backgroundColor: theme.colors.lavender },
  pressed: { opacity: 0.8 },
  feedback: { padding: 16, gap: 10, borderRadius: 16, borderWidth: 2 },
  correct: { backgroundColor: '#EDF8EA', borderColor: theme.colors.green },
  incorrect: { backgroundColor: '#FFF3BF', borderColor: '#A86A00' },
});

// Compact spacing only: keep readable text, 56-point targets and natural height.
// Wrapping controls allows enlarged text to use another row instead of clipping.
const compactStyles = StyleSheet.create({
  scroll: { flexGrow: 1, padding: 10, alignItems: 'center' },
  page: { width: '100%', maxWidth: 860, gap: 10, paddingVertical: 4 },
  title: { color: theme.colors.navy, fontSize: 26, fontWeight: '800' },
  notice: { backgroundColor: '#FFF3BF', borderRadius: 14, padding: 10 },
  card: { backgroundColor: theme.colors.white, borderRadius: theme.radii.card, padding: 12, gap: 10, borderWidth: 1, borderColor: theme.colors.border },
  heading: { color: theme.colors.navy, fontSize: 24, fontWeight: '800' },
  body: { color: theme.colors.navy, fontSize: 18, lineHeight: 25 },
  example: { padding: 12, gap: 6, borderRadius: 14, backgroundColor: theme.colors.lavender },
  actions: { gap: 8 },
  options: { gap: 8 },
  option: { borderWidth: 2, borderColor: theme.colors.border, borderRadius: 14, padding: 12, minHeight: 56 },
  feedback: { padding: 12, gap: 6, borderRadius: 14, borderWidth: 2 },
  writingActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'stretch' },
  writingAction: { flexGrow: 1, flexShrink: 1, flexBasis: 140, minWidth: 0 },
});
