import { createFileRoute } from '@tanstack/react-router'
import { upcomingEvents } from '~/lib/health'
import { addDays, todayIso } from '~/lib/dates'
import { prisma } from '~/server/db'
import { petDetail, petInclude } from '~/server/mappers'

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n')
const compact = (d: string) => d.replace(/-/g, '')

// Subscribable iCalendar feed of due dates. The URL token is the credential; rotate it in Settings.
export const Route = createFileRoute('/api/calendar/$token')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const token = params.token.replace(/\.ics$/, '')
        const user = await prisma.user.findUnique({ where: { calendarToken: token }, select: { id: true } })
        if (!user) return new Response('Not found', { status: 404 })
        const pets = await prisma.pet.findMany({ where: { ownerId: user.id, archivedAt: null }, include: petInclude })
        const from = addDays(todayIso(), -30)
        const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
        const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pet Health Record//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Pet care']
        for (const p of pets.map(petDetail)) {
          for (const e of upcomingEvents(p)) {
            if (e.date < from) continue
            lines.push('BEGIN:VEVENT', `UID:${e.uid}@pet-emr`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${compact(e.date)}`,
              `DTEND;VALUE=DATE:${compact(addDays(e.date, 1))}`, `SUMMARY:${esc(e.title)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT')
          }
        }
        lines.push('END:VCALENDAR')
        return new Response(lines.join('\r\n') + '\r\n', {
          headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="pet-care.ics"', 'cache-control': 'no-store' },
        })
      },
    },
  },
})
