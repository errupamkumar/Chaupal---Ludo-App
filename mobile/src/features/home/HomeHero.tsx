import React, { useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Toran } from '../../core/design/Toran';
import { HeroSky } from './DuskSky';
import { HERO_HEIGHT, SKY } from './sky';

/**
 * The top of Home: dusk over the chaupal. A toran hangs across a deep evening sky, the sun sets
 * behind the hills with slowly turning rays, and the profile and the Chaupal name sit on the sky.
 * This is the one cinematic moment of the app; everything below it stays calm.
 */
export function HomeHero({ children }: { children: ReactNode }) {
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <View style={styles.hero} onLayout={onLayout}>
      {width > 0 ? <HeroSky width={width} height={HERO_HEIGHT} /> : null}
      <Toran />
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { width: '100%', height: HERO_HEIGHT, overflow: 'hidden', backgroundColor: SKY.top },
  content: { flex: 1, paddingHorizontal: 16, paddingBottom: 46 },
});
