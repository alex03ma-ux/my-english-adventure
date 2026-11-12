import { Pressable, StyleSheet, Text, View } from 'react-native';
import AppIcon, { type AppIconName } from './AppIcon';
import { theme } from '../theme/theme';

const items: { label: string; icon: AppIconName; active?: boolean }[] = [
  { label: 'Inicio', icon: 'home', active: true },
  { label: 'Juegos', icon: 'games' }, { label: 'Niveles', icon: 'levels' },
  { label: 'Logros', icon: 'achievements' }, { label: 'Perfil', icon: 'profile' },
];
export default function MobileBottomBar({ onHome }: { onHome: () => void }) {
  return (
    <View style={styles.bar}>
      {items.map(item => (
        <Pressable key={item.label} accessibilityRole="button"
          accessibilityLabel={item.active ? 'Inicio' : item.label + '. Próximamente'}
          accessibilityState={{ disabled: !item.active, selected: !!item.active }}
          disabled={!item.active} onPress={item.active ? onHome : undefined}
          style={[styles.item, item.active && styles.selected]}>
          <AppIcon name={item.icon} size={24} color={item.active ? theme.colors.yellow : theme.colors.white} />
          <Text style={[styles.label, item.active && styles.activeLabel]}>{item.label}</Text>
        </Pressable>
      ))}
      <Text style={styles.pending}>Juegos, Niveles, Logros y Perfil: próximamente.</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 0, backgroundColor: theme.colors.deepPurple, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 4, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  item: { flexGrow: 1, flexBasis: '20%', minHeight: 60, alignItems: 'center', justifyContent: 'center', paddingVertical: 4, paddingHorizontal: 2, borderRadius: 18 },
  selected: { backgroundColor: theme.colors.purple },
  label: { width: '100%', flexShrink: 1, fontSize: 16, color: theme.colors.white, textAlign: 'center' },
  activeLabel: { color: theme.colors.yellow, fontWeight: '800' },
  pending: { width: '100%', fontSize: 16, color: '#E0D1FF', textAlign: 'center', paddingVertical: 2 },
});
