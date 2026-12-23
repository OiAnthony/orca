// CI only: what a first-time prompt shows, and what leaving or undoing it does.
const { execFileSync, spawn } = require('node:child_process')
const { join } = require('node:path')
const { launch, fresh, drop, sh, base, released, next } = require('./orchestrate.cjs')
const say = (k, v) => console.log(`[prompt] ${k}: ${v}`)
const USER = `${process.env.HOME}/Library/Application Support/com.apple.TCC/TCC.db`
const rows = () =>
  sh(
    `sudo sqlite3 "${USER}" "SELECT service,client,auth_value,auth_reason FROM access WHERE service='kTCCServiceReminders'" || true`
  )
    .trim()
    .replaceAll('\n', ' ; ')
const windows = () =>
  sh(
    `swift "${process.env.WINDOWS_SOURCE}" | grep -iE 'UserNotificationCenter|tccd|CoreServicesUIAgent' || true`
  ).trim()
const quiet = (s) => {
  try {
    return sh(s)
  } catch (e) {
    return String(e.stdout)
  }
}
const ask = join(base, 'ask')
sh(`swiftc -o "${ask}" "${process.env.ASK_SOURCE}"`)
for (const [name, app, arm] of [
  ['released', released, 'main'],
  ['next', next, 'both']
]) {
  const u = fresh()
  // Stands in for the user's own Orca: another process with the same identity.
  const other = spawn(join(app, 'Contents/MacOS/Orca'), ['-e', 'setInterval(()=>{},1000)'], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
  })
  say(`${name} rows at start`, rows())
  const r = launch(arm, app, {
    userData: u,
    terminal: true,
    command: `"${ask}" > "${u}/ask.log" 2>&1 &`
  })
  say(`${name} launch`, `${r.error ?? 'ok'} ${r.executable}`)
  sh('sleep 6')
  say(`${name} windows with prompt`, windows())
  sh(`screencapture -x "${process.env.SHOTS}/${name}.png"`)
  say(`${name} rows while open`, rows())
  sh(`kill $(pgrep -x ask) || true; sleep 4`)
  say(`${name} windows after the asker exits`, windows())
  sh(`screencapture -x "${process.env.SHOTS}/${name}-after.png"`)
  say(`${name} rows after the asker exits`, rows())
  say(`${name} log`, quiet(`cat "${u}/ask.log"`))
  if (name === 'next') {
    sh('sudo killall UserNotificationCenter || true; sleep 2')
    const req = sh(`codesign -d -r- "${app}" 2>/dev/null`).split('designated => ')[1].trim()
    execFileSync('/usr/bin/csreq', ['-r', `=${req}`, '-b', join(base, 'c.bin')])
    const hex = require('node:fs').readFileSync(join(base, 'c.bin')).toString('hex')
    sh(
      `sudo sqlite3 "${USER}" "INSERT OR REPLACE INTO access (service,client,client_type,auth_value,auth_reason,auth_version,csreq,flags,indirect_object_identifier) VALUES ('kTCCServiceReminders','com.stablyai.orca',0,0,2,1,X'${hex}',0,'UNUSED')"; sudo killall tccd; sleep 2`
    )
    say('denied row', rows())
    say('tccutil', quiet('tccutil reset Reminders com.stablyai.orca 2>&1'))
    sh('sleep 4')
    say('rows after undo', rows())
    say('other Orca process alive', other.exitCode === null && other.signalCode === null)
    say('daemon alive', quiet(`kill -0 ${r.pid} && echo yes`))
  }
  other.kill()
  drop(u)
}
