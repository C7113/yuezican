import { spawn } from 'node:child_process'
import path from 'node:path'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const PORT = 9334
const url = process.argv[2] || 'https://github.com/settings/tokens/new'
const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  '--no-first-run', '--no-default-browser-check',
  `--user-data-dir=${path.join(process.cwd(), '.chrome-gh')}`,
  '--window-position=0,0', '--window-size=1180,900',
  url,
], { stdio: 'ignore', detached: true })
chrome.unref()
console.log('chrome pid', chrome.pid)
process.exit(0)
