import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { COLORS } from '../gameModel';

const styles = StyleSheet.create({
  piece: { position: 'absolute', top: 0, width: 9, height: 15, borderRadius: 2 },
});

export default function ConfettiPiece({ index }: { index: number }) {
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1900 + (index % 5) * 170,
        delay: (index % 6) * 160,
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [index, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-40, 820],
  });
  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', `${360 + (index % 3) * 180}deg`],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.08, 0.9, 1],
    outputRange: [0, 1, 1, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.piece,
        {
          left: `${(index * 37) % 100}%`,
          backgroundColor: COLORS[index % COLORS.length],
          opacity,
          transform: [{ translateY }, { rotate }],
        },
      ]}
    />
  );
}
