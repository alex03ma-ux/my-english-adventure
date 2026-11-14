import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import AppButton from '../components/AppButton';
import { theme } from '../theme/theme';
import { DAY_ONE_EXERCISES, DAY_ONE_LESSON, getDayOneFeedback, TENSE_LABELS } from '../features/daily-verbs/day-one-content';
import {
  advanceDayOneSession, createDayOneSession, getDayOneSummary,
  revealListeningTranscript, submitDayOneAnswer, TEMPORARY_PROGRESS_NOTICE,
} from '../features/daily-verbs/day-one-session';
import { createListeningAudio, type AudioStatus } from '../features/daily-verbs/listening-audio';

const newSession = () => createDayOneSession(DAY_ONE_LESSON.id, DAY_ONE_EXERCISES);

export default function DayOneScreen() {
  const [studying, setStudying] = useState(true);
  const [verbIndex, setVerbIndex] = useState(0);
  const [session, setSession] = useState(newSession);
  const [selection, setSelection] = useState<{ exerciseId: string; optionId: string } | null>(null);
  const [written, setWritten] = useState<{ exerciseId: string; text: string } | null>(null);
  const scroll = useRef<ScrollView>(null);
  const audio = useRef<ReturnType<typeof createListeningAudio> | null>(null);
  const [audioStatus, setAudioStatus] = useState<AudioStatus>('ready');
  const reset = useCallback(() => {
    setStudying(true); setVerbIndex(0); setSession(newSession()); setSelection(null); setWritten(null);
  }, []);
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
  }, [studying, verbIndex, session.currentIndex, session.phase]);

  const verb = DAY_ONE_LESSON.verbs[verbIndex];
  const exercise = session.exercises[session.currentIndex];
  const exerciseContent = DAY_ONE_EXERCISES.find(item => item.id === exercise.id)!;
  const exerciseVerb = DAY_ONE_LESSON.verbs.find(item => item.id === exercise.verbId)!;
  const solved = session.solvedExerciseIds.includes(exercise.id);
  const attempts = session.attempts.filter(attempt => attempt.exerciseId === exercise.id);
  const feedback = attempts.at(-1);
  const bilingualFeedback = feedback ? getDayOneFeedback(exerciseContent, feedback.isCorrect) : null;
  const summary = getDayOneSummary(session);
  const selectedOption = selection?.exerciseId === exercise.id ? selection.optionId : null;
  const writing = exercise.type === 'fill-in-the-blank';
  const listening = exercise.type === 'listening';
  const transcriptVisible = session.transcriptExerciseIds.includes(exercise.id);
  useEffect(() => {
    audio.current?.stop(); setAudioStatus('ready');
    return () => audio.current?.stop();
  }, [exercise.id, studying, session.phase]);
  const writtenText = written?.exerciseId === exercise.id ? written.text : '';
  const answer = writing ? writtenText : selectedOption;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView ref={scroll} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.page}>
          <Text style={styles.eyebrow}>MY ENGLISH ADVENTURE · PRÁCTICA LOCAL</Text>
          <Text accessibilityRole="header" style={styles.title}>Día 1 · Cinco verbos</Text>
          <View style={styles.notice}><Text style={styles.body}>{TEMPORARY_PROGRESS_NOTICE}</Text></View>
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
              <Text style={styles.body}>Resolviste los cinco verbos. Este resultado es temporal: no modifica tu dominio ni desbloquea el Día 2.</Text>
              <View style={styles.example}>
                <Text style={styles.english}>Preguntas resueltas: {summary.correctAnswers} de {summary.totalQuestions}</Text>
                <Text style={styles.body}>Aciertos al primer intento: {summary.firstTryCorrectAnswers}</Text>
                <Text style={styles.body}>Errores: {summary.incorrectAttempts}</Text>
                <Text style={styles.body}>Comprobaciones totales: {summary.totalAttempts}</Text>
                <Text style={styles.body}>Escuchas realizadas como lectura alternativa: {summary.readingAlternatives}</Text>
              </View>
              <AppButton label="Volver a estudiar y practicar" onPress={reset} />
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.caption}>PREGUNTA {session.currentIndex + 1} DE 15 · {listening ? 'ESCUCHA' : TENSE_LABELS[exerciseContent.tense]}</Text>
              {listening ? (
                <View style={styles.options}>
                  <Text accessibilityRole="header" style={styles.heading}>Escucha y elige el significado en español</Text>
                  <AppButton label="Escuchar" onPress={() => audio.current?.play(exerciseContent.completedSentence, setAudioStatus)} />
                  <Text accessibilityLiveRegion="polite" style={styles.body}>
                    {audioStatus === 'unavailable' ? 'No hay voz inglesa disponible aquí. Puedes volver a intentar o usar la transcripción.' :
                      audioStatus === 'error' ? 'No se pudo reproducir. Puedes reintentar o usar la transcripción.' :
                      audioStatus === 'speaking' ? 'Reproduciendo… Puedes repetir sin penalización.' :
                      audioStatus === 'starting' ? 'Solicitando reproducción. Si no oyes nada, usa la transcripción o vuelve a intentar.' :
                      'Puedes escuchar cuantas veces necesites, sin penalización.'}
                  </Text>
                  {!transcriptVisible && !solved && <AppButton label="No puedo escuchar: mostrar transcripción" variant="secondary"
                    onPress={() => {
                      audio.current?.stop(); setAudioStatus('ready');
                      setSession(previous => revealListeningTranscript(previous, exercise.id));
                    }} />}
                  {transcriptVisible && !solved && <View style={styles.notice}>
                    <Text style={styles.body}>Lectura alternativa · Sin penalización</Text>
                    <Text style={styles.english}>{exerciseContent.completedSentence}</Text>
                  </View>}
                </View>
              ) : <>
                <Text style={styles.body}>{writing
                  ? `Completa la oración con la forma correcta del verbo ${exerciseVerb.baseForm} (${exerciseVerb.translation}).`
                  : `Verbo: ${exerciseVerb.baseForm} · Elige la forma que completa la frase.`}</Text>
                <Text accessibilityRole="header" style={styles.heading}>{exercise.question}</Text>
              </>}
              {writing ? (
                <View style={styles.options}>
                  <Text style={styles.body}>Escribe solo la palabra o forma verbal que falta, no toda la oración.</Text>
                  <Text style={styles.body}>Tu respuesta en inglés</Text>
                  <TextInput key={exercise.id} accessibilityLabel="Forma verbal en inglés"
                    value={writtenText} editable={!solved} autoCapitalize="none" autoCorrect={false}
                    spellCheck={false} textContentType="none" style={[styles.option, styles.english]}
                    onChangeText={text => setWritten({ exerciseId: exercise.id, text })} />
                </View>
              ) : <View accessibilityRole="radiogroup" accessibilityLabel={listening ? 'Significados en español' : 'Opciones de respuesta'} style={styles.options}>
                {exercise.options!.map(option => (
                  <Pressable key={option.id} accessibilityRole="radio" disabled={solved}
                    accessibilityState={{ checked: selectedOption === option.id, disabled: solved }}
                    onPress={() => setSelection({ exerciseId: exercise.id, optionId: option.id })}
                    style={({ pressed }) => [styles.option, selectedOption === option.id && styles.selected, pressed && styles.pressed]}>
                    <Text style={styles.english}>{selectedOption === option.id ? '● ' : '○ '}{option.text}</Text>
                  </Pressable>
                ))}
              </View>}
              <Text style={styles.body}>Intentos en esta pregunta: {attempts.length} · Resueltas: {session.solvedExerciseIds.length}/15</Text>
              {feedback && (
                <View accessibilityLiveRegion="polite" style={[styles.feedback, feedback.isCorrect ? styles.correct : styles.incorrect]}>
                  <Text style={styles.english}>{bilingualFeedback?.message}</Text>
                  {bilingualFeedback?.correct && (
                    <>
                      <Text style={styles.english}>
                        {bilingualFeedback.before}<Text style={styles.answer}>{bilingualFeedback.answer}</Text>{bilingualFeedback.after}
                      </Text>
                      <Text style={styles.body}>{bilingualFeedback.spanish}</Text>
                      <Text style={styles.body}>{exercise.explanation}</Text>
                    </>
                  )}
                </View>
              )}
              {solved ? (
                <AppButton label={session.currentIndex === 14 ? 'Ver resumen' : 'Siguiente pregunta'}
                  onPress={() => {
                    audio.current?.stop();
                    setSession(previous => advanceDayOneSession(previous, exercise.id));
                    setSelection(null);
                    setWritten(null);
                  }} />
              ) : answer?.trim() ? (
                <AppButton label="Comprobar respuesta" onPress={() => {
                  setSession(previous => submitDayOneAnswer(previous, exercise.id, answer));
                }} />
              ) : <Text style={styles.body}>{writing ? 'Escribe una respuesta para comprobarla.' : 'Selecciona una opción para comprobar tu respuesta.'}</Text>}
            </View>
          )}
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
