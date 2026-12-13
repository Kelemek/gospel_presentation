import path from 'path'

import { supabasePublicOrigin } from '@/lib/supabasePublicOrigin'

import { loadNtForms } from './forms'
import { ahOmicronSamples, respellingTweakCounts, shortFormCounts } from './omicronFold'
import { passesScores, phonemeDistance } from './passGate'

function main(): void {
  const root = path.resolve(process.cwd(), 'data/stepbible/words')
  const forms = loadNtForms(root)
  const origin = supabasePublicOrigin(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)
  const samples = ahOmicronSamples(forms, origin)
  let ahForms = 0
  let gateFlips = 0
  for (const form of forms) {
    if (!form.omicronAh.some(Boolean)) continue
    ahForms += 1
    const heard = form.classes.map((token, index) => (form.omicronAh[index] ? 'a' : token))
    const folded = passesScores({
      respellingPlain: form.respellingPlain,
      distance: phonemeDistance(heard, form.classes, form.omicronAh),
      nuclei: form.syllableCount,
      syllableCount: form.syllableCount,
      classCount: form.classes.length,
    })
    const bare = passesScores({
      respellingPlain: form.respellingPlain,
      distance: phonemeDistance(heard, form.classes),
      nuclei: form.syllableCount,
      syllableCount: form.syllableCount,
      classCount: form.classes.length,
    })
    if (folded && !bare) gateFlips += 1
  }
  process.stdout.write(`ahForms ${ahForms}\nsingleSwapGateFlips ${gateFlips}\nsamples ${samples.length}\n`)
  for (const tweak of respellingTweakCounts(forms)) {
    process.stdout.write(`${tweak.id} forms ${tweak.forms} occurrences ${tweak.occurrences}\n`)
  }
  const short = shortFormCounts(forms)
  process.stdout.write(
    `shortForms ${short.forms} occurrences ${short.occurrences} oneSyllableFinalSigma ${short.oneSyllableFinalSigma} occurrences ${short.oneSyllableFinalSigmaOccurrences}\n`,
  )
  process.stdout.write('frequency\tclipKey\trespelling\tform\turl\n')
  for (const sample of samples) {
    process.stdout.write(
      `${sample.frequency}\t${sample.clipKey}\t${sample.respellingPlain}\t${sample.form}\t${sample.url}\n`,
    )
  }
}

main()
