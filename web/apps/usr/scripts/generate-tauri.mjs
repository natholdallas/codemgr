import { spawn } from 'node:child_process'

const command = ['pnpm', 'run', 'generate']
const env = {
  ...process.env,
  NUXT_PUBLIC_TAURI: 'true',
  NUXT_PUBLIC_API_BASE: process.env.TAURI_API_BASE || 'https://codemgr.hnath.club',
}

// Node deprecates passing `args` together with `shell: true` (DEP0190). On
// Windows the command has to go through cmd.exe as a single string, because
// `pnpm` is a `.cmd` shim that cannot be spawned directly; elsewhere pnpm is
// spawned as an executable.
const child =
  process.platform === 'win32'
    ? spawn(command.join(' '), { stdio: 'inherit', shell: true, env })
    : spawn(command[0], command.slice(1), { stdio: 'inherit', env })

child.on('error', (error) => {
  console.error(error)
  process.exit(1)
})

child.on('close', (code) => {
  process.exit(code ?? 1)
})
