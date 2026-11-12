import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme/theme';

export type AppIconName = 'home' | 'games' | 'levels' | 'achievements' | 'challenges' | 'project' | 'settings' | 'help' | 'profile' | 'menu' | 'close' | 'play' | 'login' | 'signup';
const glyphs: Record<AppIconName, string> = {
  home: '⌂', games: '✦', levels: '↗', achievements: '☆', challenges: '◎',
  project: '◇', settings: '⚙', help: '?', profile: '♙',
  menu: '☰', close: '×', play: '▶', login: '➜', signup: '＋',
};
export default function AppIcon({ name, size = 28, color = theme.colors.navy }: { name: AppIconName; size?: number; color?: string }) {
  return (
    <View accessible={false} importantForAccessibility="no" style={styles.container}>
      <Text accessible={false} style={{ color, fontSize: size, fontWeight: '800', textAlign: 'center' }}>{glyphs[name]}</Text>
    </View>
  );
}
const styles = StyleSheet.create({ container: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 } });
