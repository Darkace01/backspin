const { spawnSync } = require('child_process')
const path = require('path')

const result = spawnSync(['npx', '--yes', 'eas-cli@latest', ...process.argv.slice(2)].join(' '), {
  cwd: path.resolve(__dirname, '..'),
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, EAS_NO_VCS: '1', EAS_PROJECT_ROOT: path.resolve(__dirname, '../..') },
})
process.exit(result.status ?? 1)
