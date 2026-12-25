import { useCallback, useRef } from 'react'
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native'
import { haptics } from './haptics'

export function useScrollTicks(step = 70) {
  const last = useRef(0)
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
      if (contentOffset.y < 0 || contentOffset.y + layoutMeasurement.height > contentSize.height + 1) return
      const notch = Math.floor(contentOffset.y / step)
      if (notch === last.current) return
      last.current = notch
      haptics.scroll()
    },
    [step],
  )
  return { onScroll, scrollEventThrottle: 16 }
}
