import { useState, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import AppButton from '../components/AppButton';
import DailyVerbPractice from '../components/DailyVerbPractice';
import { temporaryReviewCenter } from '../features/daily-verbs/review-center';
import { createDayOneReinforcement, selectDayOneDifficulties } from '../features/daily-verbs/day-one-reinforcement';
import { getDayOneBankExercises } from '../features/daily-verbs/day-one-attempts';
import type { DayOneSession } from '../features/daily-verbs/day-one-session';
import { theme } from '../theme/theme';

export default function ReviewCenterScreen() {
  const source = useSyncExternalStore(temporaryReviewCenter.subscribe, temporaryReviewCenter.getSnapshot, () => null);
  const [active, setActive] = useState<DayOneSession | null>(null);
  if (active && source) return <DailyVerbPractice reviewSession={active} reviewBank={source.bank} onExitReview={() => setActive(null)} />;
  const difficulties = source ? selectDayOneDifficulties(source.session) : [];
  const content = source ? getDayOneBankExercises(source.bank) : [];
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.page}>
          <Text accessibilityRole="header" style={styles.title}>Centro de repaso</Text>
          <Text style={styles.body}>Práctica voluntaria: no modifica los resultados de tus evaluaciones, el dominio ni el conteo de cinco sesiones correctas.</Text>
          <View style={styles.notice}>
            <Text style={styles.body}>Datos temporales, no guardados. Se utiliza únicamente la última evaluación del Día 1 terminada en esta aplicación. Al recargar o cerrar la aplicación se pierden.</Text>
          </View>
          {!source ? <View style={styles.card}>
            <Text style={styles.body}>Todavía no hay una evaluación terminada disponible. Completa el Día 1 para identificar dificultades reales.</Text>
            <AppButton label="Ir al Día 1" onPress={() => router.push('/day-one')} />
          </View> : <View style={styles.card}>
            <Text style={styles.heading}>Día 1 · Intento {source.attemptNumber} · Banco {source.bank}</Text>
            {difficulties.length ? <>
              <Text style={styles.body}>{difficulties.length} preguntas con errores, pistas, transcripción o solución revelada. Se priorizan las soluciones reveladas, los errores y las ayudas.</Text>
              <Text style={styles.body}>Se practicarán únicamente los verbos y tiempos relacionados con esas dificultades.</Text>
              <Text style={styles.body}>{[...new Set(difficulties.map(e => content.find(c => c.id === e.id)?.verbId))].join(' · ')}</Text>
              <AppButton label="Practicar mis dificultades" onPress={() => setActive(createDayOneReinforcement(source.session))} />
            </> : <Text style={styles.body}>No se detectaron dificultades en la última evaluación. No se generarán preguntas de refuerzo sin resultados que las justifiquen.</Text>}
          </View>}
          <AppButton label="Volver al inicio" variant="secondary" onPress={() => router.replace('/')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  scroll: { flexGrow: 1, alignItems: 'center', padding: 12 },
  page: { width: '100%', maxWidth: 860, gap: 14, paddingVertical: 8 },
  title: { fontSize: 28, fontWeight: '800', color: theme.colors.navy },
  heading: { fontSize: 22, fontWeight: '700', color: theme.colors.navy },
  body: { fontSize: 18, lineHeight: 26, color: theme.colors.navy },
  notice: { backgroundColor: '#FFF3BF', padding: 12, borderRadius: 14 },
  card: { backgroundColor: theme.colors.white, borderRadius: 16, padding: 14, gap: 14 },
});
