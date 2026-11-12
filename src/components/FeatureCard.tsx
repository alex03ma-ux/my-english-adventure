import { useState } from 'react';
import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import AppIcon, { type AppIconName } from './AppIcon';
import { theme } from '../theme/theme';

type FeatureCardProps = { title: string; icon: AppIconName; accent: string; horizontal?: boolean };
const featureImages: Partial<Record<AppIconName, ImageSourcePropType>> = {
  games: require('../../assets/icons/control_morado_3d_256.png'),
  levels: require('../../assets/icons/grafica_azul_3d_256.png'),
  achievements: require('../../assets/icons/trofeo_dorado_3d_256.png'),
  challenges: require('../../assets/icons/diana_roja_3d_256.png'),
};

export default function FeatureCard({ title, icon, accent, horizontal = false }: FeatureCardProps) {
  const image = featureImages[icon];
  const [cardWidth, setCardWidth] = useState(0);
  const imageSize = cardWidth > 0 && cardWidth < 160 ? Math.min(56, cardWidth - 20) : 62;
  return (
    <View style={[styles.card, horizontal && styles.horizontal]} accessibilityLabel={title + '. Disponible próximamente'}
      onLayout={event => setCardWidth(event.nativeEvent.layout.width)}>
      <View style={styles.icon}>
        {image ? (
          <Image source={image} resizeMode="contain" style={[styles.iconImage, { width: imageSize, height: imageSize }]} accessible={false} importantForAccessibility="no" />
        ) : <AppIcon name={icon} size={36} color={accent} />}
      </View>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  card: { flex: 1, padding: 10, gap: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.white, borderRadius: theme.radii.card, borderWidth: 1, borderColor: theme.colors.white, boxShadow: '0px 5px 10px rgba(53,60,156,0.18)' },
  horizontal: { flexDirection: 'row' },
  icon: { width: 44, height: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  iconImage: { position: 'absolute' },
  title: { flexShrink: 1, fontSize: 18, color: theme.colors.navy, fontWeight: '800', textAlign: 'center' },
});
