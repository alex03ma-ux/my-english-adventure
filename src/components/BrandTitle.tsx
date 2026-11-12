import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme/theme';

export default function BrandTitle({ size = 48, compact = false, dark = false }: { size?: number; compact?: boolean; dark?: boolean }) {
  return (
    <View style={styles.brand}>
      <Text accessibilityRole={compact ? undefined : 'header'} accessibilityLabel="My English Adventure"
        style={[styles.title, { fontSize: size, color: dark ? theme.colors.navy : theme.colors.white }]}>
        My English{'\n'}<Text style={styles.adventure}>Adventure</Text>
      </Text>
      <View style={styles.swoosh} />
    </View>
  );
}
const styles = StyleSheet.create({
  brand: { alignItems: 'center', flexShrink: 1 },
  title: { fontWeight: '900', fontStyle: 'italic', textAlign: 'center', textShadowColor: '#101D64', textShadowOffset: { width: 1, height: 3 }, textShadowRadius: 2 },
  adventure: { color: theme.colors.yellow },
  swoosh: { width: '70%', height: 6, backgroundColor: theme.colors.yellow, borderRadius: 30, marginTop: 4, transform: [{ rotate: '-3deg' }] },
});
