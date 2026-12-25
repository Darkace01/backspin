import { View } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import { useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { haptics } from '../lib/haptics'
import { Cover, useArtRadius } from './Cover'

const SMALL = 'ab67616d00001e02'
const LARGE = 'ab67616d0000b273'

export function SleeveSwipe({ id, image, size, onNext, onPrevious }: { id: string; image?: string; size: number; onNext: () => void; onPrevious: () => void }) {
  const radius = useArtRadius()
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
      shift.value = 0
    },
  })
  return (
    <GestureDetector gesture={pan}>
      <View accessible accessibilityRole="image" accessibilityLabel="Album cover" style={{ alignSelf: 'center', borderRadius: radius, boxShadow: '0px 18px 40px rgba(20,4,8,0.35)' }}>
        <Cover key={id} src={image?.replace(SMALL, LARGE)} size={size} />
      </View>
    </GestureDetector>
  )
}
