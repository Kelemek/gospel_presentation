import { Capacitor } from '@capacitor/core'
import { Printer } from '@capgo/capacitor-printer'
import { captureConferenceTablePrinted } from '@/lib/conferenceTable/conferenceTableAnalytics'

export async function printConferenceTable(): Promise<void> {
  captureConferenceTablePrinted()
  if (Capacitor.isNativePlatform()) {
    await Printer.printWebView({ name: 'Conference Table' })
    return
  }
  window.print()
}
