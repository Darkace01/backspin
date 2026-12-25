export function Cover({ src, size = 44 }: { src?: string; size?: number }) {
  return src ? (
    <img className="cover" src={src} alt="" width={size} height={size} loading="lazy" />
  ) : (
    <span className="cover cover-empty" style={{ width: size, height: size }} />
  )
}
