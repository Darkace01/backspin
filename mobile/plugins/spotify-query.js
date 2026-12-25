const { withAndroidManifest } = require('expo/config-plugins')

module.exports = (config) =>
  withAndroidManifest(config, (result) => {
    const { manifest } = result.modResults
    manifest.queries ??= []
    const present = manifest.queries.some((query) =>
      query.intent?.some((intent) => intent.data?.some((data) => data.$['android:scheme'] === 'spotify')),
    )
    if (!present) {
      manifest.queries.push({
        intent: [{ action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }], data: [{ $: { 'android:scheme': 'spotify' } }] }],
      })
    }
    return result
  })
