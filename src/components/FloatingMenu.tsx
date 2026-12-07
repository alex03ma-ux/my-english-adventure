import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppButton from './AppButton';
import AppIcon, { type AppIconName } from './AppIcon';
import BrandTitle from './BrandTitle';
import { theme } from '../theme/theme';
import { router } from 'expo-router';

type Props = { onHome: () => void; onProject: () => void };
const entries: { label: string; icon: AppIconName; action?: 'home' | 'project' | 'review' }[] = [
  { label: 'Inicio', icon: 'home', action: 'home' },
  { label: 'Centro de repaso', icon: 'levels', action: 'review' },
  { label: 'Juegos interactivos', icon: 'games' },
  { label: 'Progreso y niveles', icon: 'levels' },
  { label: 'Ranking y logros', icon: 'achievements' },
  { label: 'Retos diarios', icon: 'challenges' },
  { label: 'Conoce el proyecto', icon: 'project', action: 'project' },
  { label: 'Configuración', icon: 'settings' },
  { label: 'Ayuda', icon: 'help' },
];

export default function FloatingMenu({ onHome, onProject }: Props) {
  const [mode, setMode] = useState<'hover' | 'pinned' | null>(null);
  const modeRef = useRef<'hover' | 'pinned' | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = mode !== null;
  useEffect(() => {
    if (Platform.OS !== 'web' || !open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (closeTimer.current !== null) clearTimeout(closeTimer.current);
        closeTimer.current = null;
        modeRef.current = null;
        setMode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);
  const cancelClose = () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const changeMode = (value: 'hover' | 'pinned' | null) => {
    cancelClose();
    modeRef.current = value;
    setMode(value);
  };
  useEffect(() => () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
  }, []);
  const leaveHover = () => {
    cancelClose();
    if (modeRef.current === 'hover') {
      closeTimer.current = setTimeout(() => {
        if (modeRef.current === 'hover') changeMode(null);
      }, 200);
    }
  };
  const { width } = useWindowDimensions();
  const panoramaMargin = Math.max(0, (width - theme.layout.maxWidth) / 2);
  const close = () => changeMode(null);
  const navigate = (action: 'home' | 'project' | 'review') => {
    close();
    if (action === 'review') router.push('/review');
    else if (action === 'home') onHome(); else onProject();
  };
  const openOnHover = () => {
    // Touch screens must not open the panel through emulated mouse events.
    if (Platform.OS === 'web' && typeof window !== 'undefined' &&
      window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) {
      cancelClose();
      if (modeRef.current !== 'pinned') changeMode('hover');
    }
  };
  const panel = (
        <View style={Platform.OS === 'web' ? styles.webOverlay : styles.overlay}>
          <Pressable testID="menu-backdrop" accessibilityRole="button" accessibilityLabel="Cerrar menú"
            onPress={close} style={styles.backdrop} />
          <Pressable testID="menu-panel" accessible={false} onHoverIn={cancelClose} onHoverOut={leaveHover}
            style={[styles.panel, { width: Math.min(380, width - 24), marginLeft: panoramaMargin }]}>
          <SafeAreaView style={{ flex: 1 }} accessibilityViewIsModal onAccessibilityEscape={close}>
            <ScrollView contentContainerStyle={styles.panelContent}>
              <View style={styles.panelControls}>
              <Pressable testID="menu-pin" accessibilityRole="button" accessibilityLabel="Mantener menú abierto"
                onPress={() => changeMode('pinned')} style={styles.close}><AppIcon name="menu" color={theme.colors.white} /></Pressable>
              <Pressable testID="menu-close" accessibilityRole="button" accessibilityLabel="Cerrar menú"
                onPress={close} style={styles.close}><AppIcon name="close" color={theme.colors.white} /></Pressable>
              </View>
              <BrandTitle size={30} compact />
              <View style={styles.entries}>
                {entries.map(entry => (
                  <Pressable key={entry.label} accessibilityRole="button" disabled={!entry.action}
                    accessibilityState={{ disabled: !entry.action }}
                    onPress={entry.action ? () => navigate(entry.action!) : undefined}
                    style={[styles.entry, entry.action === 'home' && styles.selected]}>
                    <AppIcon name={entry.icon} color={entry.action === 'home' ? theme.colors.navy : theme.colors.white} />
                    <View style={styles.entryText}>
                      <Text style={[styles.label, entry.action === 'home' && styles.selectedLabel]}>{entry.label}</Text>
                      {!entry.action && <Text style={styles.pending}>Próximamente</Text>}
                    </View>
                  </Pressable>
                ))}
              </View>
              <View style={styles.access}>
                <AppButton label="Crear cuenta" icon="signup" disabled />
                <AppButton label="Iniciar sesión" icon="login" variant="secondary" disabled />
                <Text style={styles.pending}>Acceso disponible próximamente.</Text>
              </View>
            </ScrollView>
          </SafeAreaView>
          </Pressable>
        </View>
  );
  return (
    <>
      <Pressable testID="menu-trigger" accessibilityRole="button" accessibilityLabel="Abrir menú"
        accessibilityState={{ expanded: open }} onPress={() => changeMode('pinned')}
        onHoverIn={openOnHover} onHoverOut={leaveHover} style={[styles.trigger, { left: panoramaMargin + 12 }]}>
        <AppIcon name="menu" color={theme.colors.white} size={30} />
      </Pressable>
      {Platform.OS === 'web' ? (open && panel) : (
        <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
          {panel}
        </Modal>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  trigger: { position: 'absolute', top: 12, left: 12, zIndex: 20, width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: '#CBB3FF', backgroundColor: theme.colors.deepPurple, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 10px rgba(30,0,80,0.25)' },
  overlay: { flex: 1 },
  webOverlay: { ...StyleSheet.absoluteFill, zIndex: 19 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,12,48,0.45)' },
  panel: { height: '100%', backgroundColor: theme.colors.deepPurple, borderTopRightRadius: 32, borderBottomRightRadius: 32, borderRightWidth: 2, borderColor: theme.colors.purple },
  panelContent: { padding: 18, gap: 18 },
  panelControls: { flexDirection: 'row', justifyContent: 'space-between' },
  close: { alignSelf: 'flex-end', minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  entries: { gap: 6 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 52, borderRadius: 28 },
  selected: { backgroundColor: theme.colors.yellow },
  entryText: { flex: 1 },
  label: { fontSize: 18, fontWeight: '700', color: theme.colors.white },
  selectedLabel: { color: theme.colors.navy },
  pending: { color: '#E0D1FF', fontSize: 16 },
  access: { borderTopWidth: 1, borderColor: '#A982E3', paddingTop: 18, gap: 12 },
});
