import type { ComponentType, ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { PATHS, type IconName } from '../../../shared/icons'
import { haptics } from '../lib/haptics'
import { useShade } from '../lib/mode'
import { fonts, Paint, useTheme, type Theme } from '../lib/theme'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export function Icon({ name, color, size = 22, outline = false }: { name: IconName; color: string; size?: number; outline?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={PATHS[name]}
        fillRule="evenodd"
        fill={outline ? 'none' : color}
        stroke={outline ? color : undefined}
        strokeWidth={outline ? 1.7 : undefined}
      />
    </Svg>
  )
}

const SIZES = {
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 42, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.display, fontSize: 20, lineHeight: 27 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22 },
  strong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 21 },
  small: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 18 },
} as const

export function T({ kind = 'body', muted = false, color, style, ...rest }: TextProps & { kind?: keyof typeof SIZES; muted?: boolean; color?: string }) {
  const theme = useTheme()
  return <Text {...rest} style={[SIZES[kind], { color: color ?? (muted ? theme.muted : theme.ink) }, style]} />
}

export function usePressScale() {
  const scale = useSharedValue(1)
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  return {
    style,
    onPressIn: () => scale.set(withSpring(0.94, { damping: 20, stiffness: 400 })),
    onPressOut: () => scale.set(withSpring(1, { damping: 12, stiffness: 300 })),
  }
}

export function Button({
  label,
  icon,
  primary = false,
  accent,
  disabled = false,
  onPress,
  style,
}: {
  label: string
  icon?: IconName
  primary?: boolean
  accent?: string
  disabled?: boolean
  onPress: () => void
  style?: StyleProp<ViewStyle>
}) {
  const theme = useTheme()
  const press = usePressScale()
  const color = primary ? theme.onAccent : theme.ink
  const fill = accent ?? theme.accent
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={[
        styles.button,
        { backgroundColor: primary ? fill : theme.surface, opacity: disabled ? 0.45 : 1 },
        press.style,
        style,
      ]}
    >
      {icon && <Icon name={icon} color={color} size={18} />}
      <T kind="strong" color={color} style={{ fontSize: 15 }} numberOfLines={1}>
        {label}
      </T>
    </AnimatedPressable>
  )
}

export function IconButton({
  name,
  label,
  color,
  outline,
  size = 22,
  width = 44,
  height = 44,
  disabled,
  onPress,
}: {
  name: IconName
  label: string
  color?: string
  outline?: boolean
  size?: number
  width?: number
  height?: number
  disabled?: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  const press = usePressScale()
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={[styles.iconButton, { width, height }, { opacity: disabled ? 0.35 : 1 }, press.style]}
    >
      <Icon name={name} color={color ?? theme.muted} size={size} outline={outline} />
    </AnimatedPressable>
  )
}

export function RoundButton({
  name,
  label,
  size = 52,
  filled = false,
  on,
  disabled,
  onPress,
}: {
  name: IconName
  label: string
  size?: number
  filled?: boolean
  on?: boolean
  disabled?: boolean
  onPress: () => void
}) {
  const theme = useTheme()
  const press = usePressScale()
  const solid = filled || on
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected: on }}
      disabled={disabled}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={[
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
        { backgroundColor: solid ? theme.ink : theme.surface, opacity: disabled ? 0.4 : 1 },
        press.style,
      ]}
    >
      <Icon name={name} color={solid ? theme.bg : theme.ink} size={size * 0.46} />
    </AnimatedPressable>
  )
}

export const painted = (light: Theme, Screen: ComponentType) =>
  function Painted() {
    const theme = useShade(light)
    return (
      <Paint value={theme}>
        <View style={{ flex: 1, backgroundColor: theme.bg }}>
          <Screen />
        </View>
      </Paint>
    )
  }

export function Chips<V extends string>({
  options,
  value,
  accent,
  onChange,
}: {
  options: { value: V; label: string }[]
  value: V
  accent?: string
  onChange: (value: V) => void
}) {
  const theme = useTheme()
  const fill = accent ?? theme.accent
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
      {options.map((option) => {
        const on = option.value === value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (on) return
              haptics.tick()
              onChange(option.value)
            }}
            style={[styles.chip, { backgroundColor: on ? fill : 'transparent', borderColor: on ? fill : theme.line }]}
          >
            <T kind="strong" color={on ? theme.onAccent : theme.ink} style={{ fontSize: 14 }}>
              {option.label}
            </T>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

export function Switcher<V extends string>({ options, value, onChange }: { options: { value: V; label: string }[]; value: V; onChange: (value: V) => void }) {
  const theme = useTheme()
  return (
    <View style={[styles.switcher, { backgroundColor: theme.raised }]}>
      {options.map((option) => {
        const on = option.value === value
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: on }}
            onPress={() => {
              if (on) return
              haptics.tick()
              onChange(option.value)
            }}
            style={[styles.switch, on && { backgroundColor: theme.ink }]}
          >
            <T kind="strong" color={on ? theme.bg : theme.ink} style={{ fontSize: 14 }}>
              {option.label}
            </T>
          </Pressable>
        )
      })}
    </View>
  )
}

export function ToggleChips({ options }: { options: { label: string; on: boolean; onPress: () => void }[] }) {
  const theme = useTheme()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
      {options.map(({ label, on, onPress }) => (
        <Pressable
          key={label}
          accessibilityRole="checkbox"
          accessibilityLabel={label}
          accessibilityState={{ checked: on }}
          onPress={() => {
            haptics.tick()
            onPress()
          }}
          style={[styles.chip, { backgroundColor: on ? theme.ink : 'transparent', borderColor: on ? theme.ink : theme.line }]}
        >
          <T kind="strong" color={on ? theme.bg : theme.ink} style={{ fontSize: 14 }}>
            {label}
          </T>
        </Pressable>
      ))}
    </ScrollView>
  )
}

export function Field(props: TextInputProps) {
  const theme = useTheme()
  return (
    <TextInput
      placeholderTextColor={theme.muted}
      autoCorrect={false}
      {...props}
      style={[styles.field, { backgroundColor: theme.surface, borderColor: theme.line, color: theme.ink }, props.style]}
    />
  )
}

export function Empty({ children }: { children: ReactNode }) {
  const theme = useTheme()
  return (
    <View style={[styles.empty, { borderColor: theme.line }]}>
      <T muted style={{ textAlign: 'center' }}>
        {children}
      </T>
    </View>
  )
}

export const GUTTER = 18

const styles = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 20, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
  switcher: { flexDirection: 'row', borderRadius: 22, padding: 3 },
  switch: { minHeight: 38, paddingHorizontal: 18, borderRadius: 19, justifyContent: 'center' },
  bleed: { marginHorizontal: -GUTTER, flexGrow: 0 },
  chips: { gap: 8, paddingHorizontal: GUTTER },
  chip: { minHeight: 40, paddingHorizontal: 15, borderRadius: 20, borderWidth: 2, justifyContent: 'center' },
  field: { minHeight: 50, borderWidth: 2, borderRadius: 25, paddingHorizontal: 20, fontFamily: fonts.regular, fontSize: 16 },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 26, paddingVertical: 44, paddingHorizontal: 24 },
})
