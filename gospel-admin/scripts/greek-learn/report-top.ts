import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { supabasePublicOrigin } from '@/lib/supabasePublicOrigin'

import { loadNtForms } from './forms'
import { reportTopForms } from './reportTop'
import { parseStateFile } from './state'

const STATE_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'state', 'takes.jsonl')

function main(): void {
  const root = path.resolve(process.cwd(), 'data/stepbible/words')
  const forms = loadNtForms(root)
  const rows = fs.existsSync(STATE_PATH) ? parseStateFile(fs.readFileSync(STATE_PATH, 'utf8')) : []
  const origin = supabasePublicOrigin(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)
  const lines = reportTopForms(forms, rows, origin)
  process.stdout.write('frequency\tclipKey\tpass\tform\turl\n')
  for (const line of lines) {
    process.stdout.write(
      `${line.frequency}\t${line.clipKey}\t${line.passed ? 'pass' : 'fail'}\t${line.form}\t${line.url}\n`,
    )
  }
}

main()
