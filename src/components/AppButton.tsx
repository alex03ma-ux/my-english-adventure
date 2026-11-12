import { Pressable, StyleSheet, Text, View } from 'react-native';
import AppIcon, { type AppIconName } from './AppIcon';
import { theme } from '../theme/theme';

type AppButtonProps = {
  label: string; icon?: AppIconName; variant?: 'primary' | 'secondary' | 'presentation';
  onPress?: () => void; disabled?: boolean;
};
export default function AppButton({ label, icon, variant = 'primary', onPress, disabled = false }: AppButtonProps) {
  const unavailable = disabled || !onPress;
  const light = variant !== 'secondary';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled: unavailable }}
      accessibilityHint={unavailable ? 'Disponible próximamente' : undefined}
      disabled={unavailable} onPress={onPress}
      style={({ pressed }) => [styles.button, styles[variant], pressed && styles.pressed]}>
      <View style={styles.contents}>
        {icon && <AppIcon name={icon} size={26} color={light ? theme.colors.white : theme.colors.navy} />}
        <Text style={[styles.label, { color: light ? theme.colors.white : theme.colors.navy }]}>{label}</Text>
      </View>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  button: { minHeight: 56, paddingVertical: 12, paddingHorizontal: 14, borderRadius: theme.radii.button, borderWidth: 2, justifyContent: 'center', flexShrink: 1 },
  contents: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primary: { backgroundColor: theme.colors.red, borderColor: theme.colors.white, boxShadow: '0px 4px 8px rgba(149,0,47,0.18)' },
  secondary: { backgroundColor: theme.colors.white, borderColor: theme.colors.purple },
  presentation: { backgroundColor: theme.colors.purple, borderColor: theme.colors.white },
  label: { fontSize: 20, fontWeight: '800', textAlign: 'center', flexShrink: 1 },
  pressed: { opacity: 0.8 },
});
