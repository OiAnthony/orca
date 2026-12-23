// CI only: undoing one permission entry, and whether Local Network access can be seen to fail.
const { execFileSync, spawn } = require('node:child_process')
const fs = require('node:fs')
const { join } = require('node:path')
const { launch, fresh, drop, sh, base, next } = require('./orchestrate.cjs')
const say = (k, v) => console.log(`[prompt] ${k}: ${String(v).replaceAll('\n', ' ; ')}`)
const quiet = (s) => {
  try {
    return sh(s).trim()
  } catch (e) {
    return `exit ${e.status} ${e.stdout}${e.stderr}`.trim()
  }
}
const USER = `${process.env.HOME}/Library/Application Support/com.apple.TCC/TCC.db`
const LSR =
  '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister'
const rows = () =>
  quiet(
    `sudo sqlite3 "${USER}" "SELECT service,client,auth_value FROM access WHERE client LIKE '%orca%'"`
  )
sh(`${LSR} -f "${next}"`)
const main = join(next, 'Contents/MacOS/Orca')
const other = spawn(main, ['-e', 'setInterval(()=>{},1000)'], {
  env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
})
const req = sh(`codesign -d -r- "${next}" 2>/dev/null`).split('designated => ')[1].trim()
execFileSync('/usr/bin/csreq', ['-r', `=${req}`, '-b', join(base, 'c.bin')])
const hex = fs.readFileSync(join(base, 'c.bin')).toString('hex')
const u = fresh()
const r = launch('both', next, { userData: u, terminal: true })
say('daemon', `${r.error ?? 'ok'} ${r.executable}`)
const grant = (service, v) =>
  sh(
    `sudo sqlite3 "${USER}" "INSERT OR REPLACE INTO access (service,client,client_type,auth_value,auth_reason,auth_version,csreq,flags,indirect_object_identifier) VALUES ('kTCCService${service}','com.stablyai.orca',0,${v},2,1,X'${hex}',0,'UNUSED')"`
  )
for (const v of [0, 2]) {
  grant('Reminders', v)
  grant('Calendar', 2)
  sh('sudo killall tccd; sleep 2')
  say(`rows with Reminders=${v}`, rows())
  say('tccutil', quiet('tccutil reset Reminders com.stablyai.orca 2>&1'))
  sh('sleep 5')
  say('rows after undo', rows())
  say('other Orca process alive', other.exitCode === null && other.signalCode === null)
  say('daemon alive', quiet(`kill -0 ${r.pid} && echo yes`))
}
const lan = join(base, 'lan')
sh(`swiftc -o "${lan}" "${process.env.LAN_SOURCE}"`)
const gw = quiet("route -n get default | sed -n 's/.*gateway: //p'")
say('gateway', gw)
say('neighbours', quiet('arp -an | head -5'))
const cmd = `(${lan} ${gw} 53; ${lan} ${gw} 22; ping -c1 -t2 ${gw} | tail -2; nc -z -G 3 ${gw} 53; echo nc=$?) 2>&1`
say('from the runner', quiet(cmd))
const v = fresh()
launch('both', next, { userData: v, terminal: true, command: `${cmd} > ${v}/lan.log` })
sh('sleep 14')
say('from an Orca terminal, no decision', quiet(`cat ${v}/lan.log`))
say(
  'windows',
  quiet(`swift "${process.env.WINDOWS_SOURCE}" | grep -iE 'UserNotificationCenter|SecurityAgent'`)
)
sh(`screencapture -x "${process.env.SHOTS}/lan.png"`)
say(
  'local network entries',
  quiet(
    `sudo plutil -p /Library/Preferences/com.apple.networkextension.plist | grep -iE 'stablyai|Multicast' | head -20`
  )
)
other.kill()
drop(u)
drop(v)
