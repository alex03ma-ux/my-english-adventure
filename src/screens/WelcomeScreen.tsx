import { useRef, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppButton from '../components/AppButton';
import BrandTitle from '../components/BrandTitle';
import FeatureCard from '../components/FeatureCard';
import FloatingMenu from '../components/FloatingMenu';
import LevelPath from '../components/LevelPath';
import MobileBottomBar from '../components/MobileBottomBar';
import ProjectIntroduction from '../components/ProjectIntroduction';
import type { AppIconName } from '../components/AppIcon';
import { getWelcomeLayout, theme, welcomeArtwork } from '../theme/theme';

const mobileBackground = require('../../assets/images/welcome-background-mobile.png');
const desktopBackground = require('../../assets/images/welcome-background-desktop.png');
const features: { title: string; icon: AppIconName; accent: string }[] = [
  { title: 'Juegos interactivos', icon: 'games', accent: theme.colors.purple },
  { title: 'Progreso y niveles', icon: 'levels', accent: theme.colors.blue },
  { title: 'Ranking y logros', icon: 'achievements', accent: '#A86A00' },
  { title: 'Retos diarios', icon: 'challenges', accent: theme.colors.red },
];

// A translucent feather joins the complementary artwork regions to the cloud
// extension. Characters and landscape retain the same uniform image scale.
function CloudBlend({ reverse = false }: { reverse?: boolean }) {
  return (
    <View pointerEvents="none" style={[styles.blend, reverse ? { top: 0 } : { bottom: 0 }]}>
      {Array.from({ length: 24 }, (_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: '#CCDFFF', opacity: reverse ? 1 - i / 23 : i / 23 }} />
      ))}
    </View>
  );
}

export default function WelcomeScreen() {
  const { width, height, fontScale } = useWindowDimensions();
  const layout = getWelcomeLayout(width, fontScale, height);
  const { pageWidth, phone, gutter, cardColumns } = layout;
  // Desktop identity is independent of component height, text scale or orientation.
  // The phone/portrait branch below retains its existing composition.
  const wide = !phone && pageWidth >= 1024;
  const measurementKey = pageWidth + ':' + fontScale;
  type Measure = { key: string; row: number; rowIntro: number; side: number; sideIntro: number };
  const [measure, setMeasure] = useState<Measure>({ key: '', row: 0, rowIntro: 0, side: 0, sideIntro: 0 });
  const current = measure.key === measurementKey ? measure : { key: measurementKey, row: 0, rowIntro: 0, side: 0, sideIntro: 0 };
  const record = (part: 'row' | 'rowIntro' | 'side' | 'sideIntro', measuredHeight: number) => {
    setMeasure(previous => ({
      ...(previous.key === measurementKey ? previous : { key: measurementKey, row: 0, rowIntro: 0, side: 0, sideIntro: 0 }),
      [part]: measuredHeight,
    }));
  };
  const panoramaHeight = pageWidth * welcomeArtwork.desktop.height / welcomeArtwork.desktop.width;
  const cloudTop = panoramaHeight * 0.52;
  const cloudHeight = panoramaHeight * 0.43;
  const stackGap = 16;
  const scroll = useRef<ScrollView>(null);
  const cloudScrollRef = useRef<ScrollView>(null);
  const [projectY, setProjectY] = useState(0);
  const home = () => scroll.current?.scrollTo({ y: 0, animated: true });
  const project = () => {
    scroll.current?.scrollTo({ y: wide ? cloudTop : Math.max(0, projectY - 12), animated: true });
    if (wide) cloudScrollRef.current?.scrollTo({ y: rowFits ? current.row + stackGap : 0, animated: true });
  };
  const artworkHeight = wide ? pageWidth * welcomeArtwork.desktop.height / welcomeArtwork.desktop.width : pageWidth * 1.5;
  const mobileTop = artworkHeight * welcomeArtwork.mobile.topEnd;
  const landscapeStart = artworkHeight * welcomeArtwork.mobile.landscapeStart;
  const landscapeHeight = artworkHeight - landscapeStart;
  const titleSize = wide ? Math.min(82, pageWidth * 0.043) : Math.min(54, Math.max(34, pageWidth * 0.10));

  const desktopContentWidth = pageWidth * 0.64 - gutter * 2;
  const avatarWidth = Math.min(380, desktopContentWidth * 0.48);
  const sideCardsWidth = desktopContentWidth - avatarWidth - stackGap;
  const ready = current.row > 0 && current.rowIntro > 0 && current.side > 0 && current.sideIntro > 0;
  const rowFits = ready && current.row + stackGap + current.rowIntro <= cloudHeight;
  const sideHeight = Math.max(current.side, current.sideIntro);
  const cloudScroll = ready && !rowFits && sideHeight > cloudHeight;
  const variant = rowFits ? 'row' : 'side';
  const renderCards = (columns: number, availableWidth: number, horizontal: boolean) => (
    <View style={styles.features}>
      {features.map(feature => (
        <View key={feature.title} style={{ width: (availableWidth - (columns - 1) * 12) / columns }}>
          <FeatureCard {...feature} horizontal={horizontal} />
        </View>
      ))}
    </View>
  );
  const cards = renderCards(Math.min(2, cardColumns), pageWidth - gutter * 2, false);
  const heading = (
    <>
      <BrandTitle size={titleSize} dark={!wide} />
      <View style={styles.ageBanner}><Text style={styles.ageText}>Inglés para todas las edades</Text></View>
      <Text style={styles.description}>Aprende, practica y mejora tu inglés de forma divertida y a tu ritmo</Text>
      <View style={[styles.actions, wide && styles.actionsRow]}>
        <View style={styles.action}><AppButton label="Crear cuenta" icon="signup" disabled /></View>
        <View style={styles.action}><AppButton label="Iniciar sesión" icon="login" variant="secondary" disabled /></View>
      </View>
    </>
  );
  const intro = <ProjectIntroduction compact={wide} />;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.body}>
        <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={{ width: pageWidth }}>
            {wide ? (
              <>
                <View style={{ height: artworkHeight }}>
                  <Image source={desktopBackground} resizeMode="contain" accessible={false}
                    style={{ position: 'absolute', top: 0, width: pageWidth, height: artworkHeight }} />
                  <ScrollView
                    style={[styles.desktopHeading, { top: 12, height: artworkHeight * 0.47 }]}
                    contentContainerStyle={{ paddingRight: gutter, gap: 14, paddingBottom: 12 }}
                    showsVerticalScrollIndicator>
                    {heading}
                  </ScrollView>
                  <View style={{ position: 'absolute', left: gutter, top: cloudTop, width: desktopContentWidth, height: cloudHeight }}
                    testID={'desktop-cloud-' + variant + (cloudScroll ? '-scroll' : '')}>
                    <ScrollView ref={cloudScrollRef} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8 }}
                      showsVerticalScrollIndicator>
                      <View style={variant === 'side' ? { flexDirection: 'row', gap: stackGap, alignItems: 'flex-start' } : { gap: stackGap }}>
                        <View style={{ width: rowFits ? desktopContentWidth : sideCardsWidth }}>
                          {renderCards(rowFits ? 4 : 2, rowFits ? desktopContentWidth : sideCardsWidth, rowFits)}
                        </View>
                        <View style={{ width: avatarWidth }}>
                          <ProjectIntroduction compact />
                        </View>
                      </View>
                    </ScrollView>
                  </View>
                  {/* Independent probes use the final widths of both candidates.
                      They never take space or receive focus and disappear once measured. */}
                  {!ready && (
                    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
                      style={{ position: 'absolute', left: 0, top: 0, opacity: 0 }}>
                      <View style={{ width: desktopContentWidth }} onLayout={e => record('row', e.nativeEvent.layout.height)}>
                        {renderCards(4, desktopContentWidth, true)}
                      </View>
                      <View style={{ width: avatarWidth }} onLayout={e => record('rowIntro', e.nativeEvent.layout.height)}>
                        <ProjectIntroduction compact />
                      </View>
                      <View style={{ width: sideCardsWidth }} onLayout={e => record('side', e.nativeEvent.layout.height)}>
                        {renderCards(2, sideCardsWidth, false)}
                      </View>
                      <View style={{ width: avatarWidth }} onLayout={e => record('sideIntro', e.nativeEvent.layout.height)}>
                        <ProjectIntroduction compact />
                      </View>
                    </View>
                  )}
                  <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, width: pageWidth, height: artworkHeight }}>
                    <LevelPath width={pageWidth} artworkHeight={artworkHeight} variant="desktop" fontScale={fontScale} />
                  </View>
                </View>
              </>
            ) : (
              <>
                <View style={{ height: mobileTop, overflow: 'hidden' }}>
                  <Image source={mobileBackground} resizeMode="contain" accessible={false}
                    style={{ position: 'absolute', top: 0, width: pageWidth, height: artworkHeight }} />
                  <CloudBlend />
                </View>
                <View style={[styles.cloudContent, { paddingHorizontal: gutter }]}>
                  <View style={styles.mobileHeading}>{heading}</View>
                  {cards}
                  <Text style={styles.note}>Acceso y funciones de aprendizaje disponibles próximamente.</Text>
                  <View onLayout={e => setProjectY(mobileTop + e.nativeEvent.layout.y)}>{intro}</View>
                </View>
                <View style={{ height: Math.max(landscapeHeight, fontScale > 1.25 ? 260 * fontScale : 0), backgroundColor: '#CCDFFF' }}>
                  <View style={{ height: landscapeHeight, overflow: 'hidden' }}>
                    <Image source={mobileBackground} resizeMode="contain" accessible={false}
                      style={{ position: 'absolute', top: -landscapeStart, width: pageWidth, height: artworkHeight }} />
                    <CloudBlend reverse />
                  </View>
                  <LevelPath width={pageWidth} artworkHeight={artworkHeight} variant="mobile" cropStart={landscapeStart} fontScale={fontScale} />
                </View>
              </>
            )}
          </View>
        </ScrollView>
        <FloatingMenu onHome={home} onProject={project} />
      </View>
      {phone && <MobileBottomBar onHome={home} />}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#CCDFFF' },
  body: { flex: 1, minHeight: 0 },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1, alignItems: 'center' },
  desktopHeading: { position: 'absolute', width: '42%', left: '58%' },
  mobileHeading: { gap: 12 },
  cloudContent: { backgroundColor: '#CCDFFF', paddingVertical: 14, gap: 16 },
  features: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'stretch', justifyContent: 'center' },
  ageBanner: { backgroundColor: theme.colors.yellow, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 24, borderBottomWidth: 3, borderBottomColor: '#F2A900' },
  ageText: { color: theme.colors.navy, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  description: { color: theme.colors.navy, fontSize: 22, textAlign: 'center', fontWeight: '600' },
  actions: { gap: 12 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap' },
  action: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  note: { color: theme.colors.muted, fontSize: 16, textAlign: 'center' },
  blend: { position: 'absolute', left: 0, right: 0, height: 48 },
});
