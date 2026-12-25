import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated'

function Bar({ delay, playing, color }: { delay: number; playing: boolean; color: string }) {
  const height = useSharedValue(0.3)
  useEffect(() => {
    if (playing) height.set(withDelay(delay, withRepeat(withTiming(1, { duration: 380 }), -1, true)))
    else {
      cancelAnimation(height)
      height.set(withTiming(0.3))
    }
    return () => cancelAnimation(height)
  }, [delay, height, playing])
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: height.value }] }))
  return <Animated.View style={[{ width: 3, height: 13, borderRadius: 1, backgroundColor: color, transformOrigin: 'bottom' }, style]} />
}

export function Equaliser({ playing, color }: { playing: boolean; color: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessible={false}>
      {[0, 160, 80].map((delay) => (
        <Bar key={delay} delay={delay} playing={playing} color={color} />
      ))}
    </View>
  )
}
