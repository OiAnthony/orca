// One driver per launcher: main's two files, this branch's two files, and each change alone.
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { build } from 'esbuild'
const out = process.argv[2]
const BASE = process.argv[3]
const arms = { main: [1, 1], retry: [0, 1], firstrun: [1, 0], both: [0, 0] }
for (const [arm, [oldLaunchd, oldBundle]] of Object.entries(arms)) {
  const old = { 'macos-daemon-launchd.ts': oldLaunchd, 'macos-daemon-bundle.ts': oldBundle }
  await build({
    entryPoints: [join(import.meta.dirname, 'one-launch.ts')],
    outfile: join(out, `${arm}.cjs`),
    bundle: true,
    minify: true,
    keepNames: true,
    platform: 'node',
    format: 'cjs',
    external: ['electron'],
    logLevel: 'error',
    plugins: [
      {
        name: 'arm',
        setup(b) {
          b.onLoad(
            { filter: /executable-host\/macos\/macos-daemon-(launchd|bundle)\.ts$/ },
            (a) => {
              const name = a.path.split('/').pop()
              if (!old[name]) {
                return
              }
              return {
                loader: 'ts',
                contents: execFileSync(
                  'git',
                  ['show', `${BASE}:src/main/daemon/executable-host/macos/${name}`],
                  { encoding: 'utf8' }
                )
              }
            }
          )
        }
      }
    ]
  })
}
