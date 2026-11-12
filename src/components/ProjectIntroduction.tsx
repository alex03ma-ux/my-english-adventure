import { StyleSheet, Text, View } from 'react-native';
import AppButton from './AppButton';
import AppIcon from './AppIcon';
import { theme } from '../theme/theme';

export default function ProjectIntroduction({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.card, compact && styles.compactCard]} testID="project-introduction">
      <View style={[styles.preview, compact && styles.compactPreview]}
        accessibilityLabel="Espacio reservado para el futuro video del avatar; disponible próximamente">
        <AppIcon name="play" size={compact ? 28 : 40} color={theme.colors.purple} />
        <Text style={styles.pending}>Avatar y video próximamente</Text>
      </View>
      <Text accessibilityRole="header" style={styles.heading}>Conoce My English Adventure</Text>
      <Text style={styles.description}>Juegos, retos y una ruta de A1 a C2 para aprender a tu ritmo.</Text>
      <AppButton label="Ver presentación" icon="play" variant="presentation" disabled />
    </View>
  );
}
const styles = StyleSheet.create({
  card: {
    width: '100%', maxWidth: 380, alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.82)', borderRadius: 24,
    padding: 16, gap: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)',
    boxShadow: '0px 4px 12px rgba(53,60,156,0.12)',
  },
  compactCard: { padding: 10, gap: 6 },
  preview: {
    minHeight: 130, borderRadius: 18, padding: 12,
    backgroundColor: 'rgba(220,234,255,0.65)', alignItems: 'center',
    justifyContent: 'center', gap: 8,
  },
  compactPreview: { minHeight: 72, padding: 8, gap: 4 },
  heading: {
    fontSize: 20, fontWeight: '800', color: theme.colors.navy,
    textAlign: 'center', backgroundColor: theme.colors.yellow,
    borderRadius: 14, paddingVertical: 4, paddingHorizontal: 8,
  },
  description: { fontSize: 18, color: theme.colors.navy, textAlign: 'center' },
  pending: { fontSize: 16, color: theme.colors.muted, textAlign: 'center' },
});
