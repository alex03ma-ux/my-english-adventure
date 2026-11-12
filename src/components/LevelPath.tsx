import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme/theme';

type Props = { width: number; artworkHeight: number; variant: 'desktop' | 'mobile'; cropStart?: number; fontScale: number };
const paths = {
  desktop: [
    [0.70, 0.825], [0.76, 0.755], [0.81, 0.715],
    [0.85, 0.66], [0.90, 0.625], [0.925, 0.575],
  ],
  mobile: [
    [0.25, 0.88], [0.40, 0.85], [0.54, 0.815],
    [0.66, 0.78], [0.79, 0.75], [0.86, 0.70],
  ],
};
const labels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const descriptions = [
  'Primeros pasos: palabras habituales y expresiones sencillas.',
  'Situaciones cotidianas y comunicación básica.',
  'Conversaciones sobre temas conocidos y experiencias personales.',
  'Comunicación más fluida y comprensión de textos variados.',
  'Uso avanzado del inglés en contextos amplios.',
  'Comprensión y expresión de gran precisión y complejidad.',
];
const colors = [theme.colors.green, theme.colors.cyan, theme.colors.blue, theme.colors.purple, '#BA087B', theme.colors.red];

export default function LevelPath({ width, artworkHeight, variant, cropStart = 0, fontScale }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const enlarged = fontScale > 1.25 || width < 350;
  const size = Math.max(38, Math.min(64, width * (variant === 'desktop' ? 0.035 : 0.10)));
  return (
    <>
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {enlarged ? (
        <View style={[styles.flow, { bottom: 12 }]}>
          {labels.map((label, i) => <Pressable key={label} accessibilityRole="button" accessibilityLabel={'Nivel ' + label + '. Ver información. Próximamente'}
            onPress={() => setSelected(i)} style={[styles.flowBadge, { backgroundColor: colors[i] }]}><Text style={styles.label}>{label}</Text></Pressable>)}
          <Text style={styles.flowNote}>Tu ruta de inglés de A1 a C2</Text>
        </View>
      ) : labels.map((label, i) => (
        <Pressable key={label} accessibilityRole="button" accessibilityLabel={'Nivel ' + label + '. Ver información. Próximamente'}
          accessibilityHint="Abre la descripción del nivel; contenido en preparación"
          onPress={() => setSelected(i)} style={[styles.marker, {
          left: width * paths[variant][i][0] - size / 2,
          top: artworkHeight * paths[variant][i][1] - cropStart - size,
          width: size, minHeight: size, backgroundColor: colors[i],
        }]}>
          <Text style={styles.label}>{label}</Text>
          <View style={[styles.tip, { borderTopColor: colors[i] }]} />
        </Pressable>
      ))}
      {!enlarged && (
        <View style={[styles.legend, variant === 'desktop' ? { left: '65%', right: '2%', bottom: '6%' } : { left: '6%', right: '6%', bottom: '3%' }]}>
          <Text style={styles.legendText}>Tu ruta de inglés de A1 a C2</Text>
        </View>
      )}
    </View>
    <Modal visible={selected !== null} transparent animationType="fade" onRequestClose={() => setSelected(null)}>
      <View style={styles.dialogOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar información del nivel"
          onPress={() => setSelected(null)} style={styles.dialogBackdrop} />
        <View style={styles.dialog} accessibilityViewIsModal onAccessibilityEscape={() => setSelected(null)}>
          <ScrollView contentContainerStyle={styles.dialogContent}>
            <Text accessibilityRole="header" style={styles.dialogTitle}>Nivel {selected === null ? '' : labels[selected]}</Text>
            <Text style={styles.dialogText}>{selected === null ? '' : descriptions[selected]}</Text>
            <Text style={styles.status}>Próximamente</Text>
            <Text style={styles.dialogText}>Esta vista es informativa. Las actividades de este nivel todavía no están disponibles.</Text>
            <Pressable accessibilityRole="button" onPress={() => setSelected(null)} style={styles.dismiss}>
              <Text style={styles.label}>Cerrar</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
    </>
  );
}
const styles = StyleSheet.create({
  dialogOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  dialogBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,12,48,0.55)' },
  dialog: { width: '100%', maxWidth: 440, maxHeight: '85%', backgroundColor: theme.colors.white, borderRadius: 24 },
  dialogContent: { padding: 24, gap: 16 },
  dialogTitle: { color: theme.colors.navy, fontSize: 24, fontWeight: '800' },
  dialogText: { color: theme.colors.navy, fontSize: 18 },
  status: { color: theme.colors.purple, fontSize: 18, fontWeight: '800' },
  dismiss: { minHeight: 48, backgroundColor: theme.colors.purple, borderRadius: 28, padding: 12, alignItems: 'center', justifyContent: 'center' },
  marker: { position: 'absolute', paddingVertical: 4, alignItems: 'center', justifyContent: 'center', borderRadius: 40, borderWidth: 2, borderColor: theme.colors.white, boxShadow: '0px 3px 6px rgba(16,29,100,0.3)' },
  tip: { position: 'absolute', bottom: -10, width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 10, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  label: { fontSize: 18, fontWeight: '800', color: theme.colors.white },
  legend: { position: 'absolute', backgroundColor: theme.colors.yellow, borderColor: theme.colors.white, borderWidth: 2, borderRadius: 28, paddingHorizontal: 12, paddingVertical: 8 },
  legendText: { color: theme.colors.navy, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  flow: { position: 'absolute', left: 8, right: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', padding: 8, backgroundColor: 'rgba(247,247,255,0.94)', borderRadius: 20 },
  flowBadge: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', padding: 8, borderRadius: 30 },
  flowNote: { width: '100%', color: theme.colors.navy, fontSize: 18, textAlign: 'center', fontWeight: '700' },
});
