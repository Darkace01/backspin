import { View } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { haptics } from '../lib/haptics'
import { Cover } from './Cover'

const SMALL = 'ab67616d00001e02'
const LARGE = 'ab67616d0000b273'

export function SleeveSwipe({ id, image, size, playing, onNext, onPrevious }: { id: string; image?: string; size: number; playing: boolean; onNext: () => void; onPrevious: () => void }) {
  const shift = useSharedValue(0)
  const go = (direction: number) => {
    haptics.thump()
    if (direction < 0) onNext()
    else onPrevious()
  }
  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    onUpdate: (event) => {
      shift.value = event.translationX
    },
    onFinalize: () => {
      if (Math.abs(shift.value) > size * 0.26) scheduleOnRN(go, Math.sign(shift.value))
      shift.value = withSpring(0, { damping: 18 })
    },
  })
  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: shift.value }, { rotate: `${shift.value / 24}deg` }, { scale: withSpring(playing ? 1 : 0.92, { damping: 14 }) }],
  }))
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ alignSelf: 'center', borderRadius: 28, boxShadow: '0px 18px 40px rgba(20,4,8,0.35)' }, moved]}>
        <Animated.View key={id} entering={FadeIn.duration(260)}>
          <View accessible accessibilityRole="image" accessibilityLabel="Album cover">
            <Cover src={image?.replace(SMALL, LARGE)} size={size} radius={28} />
          </View>
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  )
}
