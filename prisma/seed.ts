/**
 * Demo data. Creates one sign-in (demo@example.com / petdemo123) with two pets whose
 * dates are relative to today, so the dashboard always shows something overdue,
 * something due soon and a dose to log. Safe to run more than once: it skips when the
 * demo account exists, unless SEED_RESET=true.
 */
import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'
import { addDays, addMonths, toDbDate, todayIso } from '../src/lib/dates'
import { hashPassword } from '../src/server/password'
import { ensureUploadDir, filePath } from '../src/server/storage'

const EMAIL = process.env.DEMO_EMAIL ?? 'demo@example.com'
const PASSWORD = process.env.DEMO_PASSWORD ?? 'petdemo123'

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })
const t = todayIso()
const d = (days: number) => toDbDate(addDays(t, days))
const m = (months: number) => toDbDate(addMonths(t, months))

function pdf(lines: string[]) {
  const text = lines.map((l, i) => `BT /F1 12 Tf 60 ${740 - i * 20} Td (${l.replace(/[()\\]/g, '')}) Tj ET`).join('\n')
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let out = '%PDF-1.4\n'
  const offsets: number[] = []
  objs.forEach((o, i) => { offsets.push(Buffer.byteLength(out)); out += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const xref = Buffer.byteLength(out)
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out)
}

async function storeDoc(ownerId: string, petId: string, title: string, category: 'VACCINE_CERTIFICATE' | 'LAB_REPORT' | 'INVOICE', date: Date, lines: string[]) {
  await ensureUploadDir()
  const storageKey = randomBytes(16).toString('hex')
  const body = pdf(lines)
  await writeFile(filePath(storageKey), body)
  await prisma.document.create({ data: { ownerId, petId, title, category, date, fileName: `${title.toLowerCase().replace(/\W+/g, '-')}.pdf`, mimeType: 'application/pdf', sizeBytes: body.length, storageKey } })
}

async function main() {
  const existing = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (existing && process.env.SEED_RESET !== 'true') {
    console.log(`Demo account ${EMAIL} already exists; skipping seed.`)
    return
  }
  if (existing) await prisma.user.delete({ where: { id: existing.id } })

  const user = await prisma.user.create({ data: { email: EMAIL, name: 'Demo Owner', passwordHash: await hashPassword(PASSWORD), weightUnit: 'LB', dueSoonDays: 30 } })

  const vet = await prisma.contact.create({ data: { ownerId: user.id, role: 'PRIMARY_VET', name: 'Dr. Maya Rivera', clinic: 'Maple Street Animal Hospital', phone: '(555) 010-2040', email: 'front@maplestreetvet.example', address: '120 Maple St, Springfield', notes: 'Open Mon to Sat, 8 to 6.' } })
  await prisma.contact.create({ data: { ownerId: user.id, role: 'EMERGENCY', name: 'Springfield 24 Hour Pet ER', phone: '(555) 010-9111', address: '9 Hospital Way, Springfield', notes: 'Open 24 hours, every day.' } })
  await prisma.contact.create({ data: { ownerId: user.id, role: 'GROOMER', name: 'Sudsy Paws', phone: '(555) 010-3344' } })
  await prisma.contact.create({ data: { ownerId: user.id, role: 'INSURANCE', name: 'Example Pet Insurance', phone: '(555) 010-7000', website: 'example.com', notes: 'Claims by app, 14 days to reimburse.' } })

  // Biscuit: a dog with an allergy, an ongoing joint condition and a mix of due dates.
  const biscuit = await prisma.pet.create({
    data: {
      ownerId: user.id, name: 'Biscuit', species: 'Dog', breed: 'Golden Retriever', sex: 'MALE', neutered: true,
      dateOfBirth: toDbDate(addMonths(t, -76)), color: 'Golden, white chest patch', microchip: '985112003456789',
      insuranceProvider: 'Example Pet Insurance', insurancePolicy: 'EPI-44821', primaryVetId: vet.id,
      feeding: 'Salmon and rice adult formula, 2 cups twice a day. No chicken.', notes: 'Friendly. Nervous with nail trims; give a treat first.',
      shareToken: randomBytes(18).toString('base64url'),
    },
  })
  await prisma.vaccination.createMany({
    data: [
      { petId: biscuit.id, name: 'Rabies (3 year)', dateGiven: m(-34), nextDue: m(2), clinic: 'Maple Street Animal Hospital', veterinarian: 'Dr. Maya Rivera', lotNumber: 'RB2291', manufacturer: 'Example Bio' },
      { petId: biscuit.id, name: 'DHPP', dateGiven: m(-13), nextDue: d(-12), clinic: 'Maple Street Animal Hospital', veterinarian: 'Dr. Maya Rivera' },
      { petId: biscuit.id, name: 'Bordetella', dateGiven: m(-25), nextDue: m(-13), clinic: 'Maple Street Animal Hospital' },
      { petId: biscuit.id, name: 'Bordetella', dateGiven: m(-6), nextDue: m(6), clinic: 'Maple Street Animal Hospital' },
      { petId: biscuit.id, name: 'Leptospirosis', dateGiven: m(-11), nextDue: d(20), clinic: 'Maple Street Animal Hospital' },
    ],
  })
  const carprofen = await prisma.medication.create({ data: { petId: biscuit.id, name: 'Carprofen', purpose: 'Hip stiffness', dose: '75 mg tablet', route: 'By mouth with food', frequency: 'TWICE_DAILY', startDate: m(-4), prescribedBy: 'Dr. Maya Rivera', pharmacy: 'Maple Street Animal Hospital', refillsRemaining: 2 } })
  const heartworm = await prisma.medication.create({ data: { petId: biscuit.id, name: 'Heartworm chew', purpose: 'Heartworm and intestinal worm prevention', dose: '1 chew (51 to 100 lb)', route: 'By mouth', frequency: 'MONTHLY', startDate: m(-24), preventive: true, refillsRemaining: 0 } })
  const flea = await prisma.medication.create({ data: { petId: biscuit.id, name: 'Flea and tick chew', purpose: 'Flea and tick prevention', dose: '1 chew', frequency: 'EVERY_3_MONTHS', startDate: m(-12), preventive: true } })
  await prisma.medication.create({ data: { petId: biscuit.id, name: 'Cephalexin', purpose: 'Hot spot infection', dose: '500 mg', frequency: 'TWICE_DAILY', startDate: m(-8), endDate: toDbDate(addDays(addMonths(t, -8), 14)) } })
  await prisma.medicationDose.createMany({
    data: [
      { medicationId: heartworm.id, givenAt: new Date(`${addMonths(t, -1)}T18:00:00Z`) },
      { medicationId: heartworm.id, givenAt: new Date(`${addDays(addMonths(t, -1), -2)}T18:00:00Z`) },
      { medicationId: carprofen.id, givenAt: new Date(`${addDays(t, -1)}T15:00:00Z`) },
      { medicationId: flea.id, givenAt: new Date(`${addMonths(t, -2)}T18:00:00Z`) },
      { medicationId: carprofen.id, givenAt: new Date(`${addDays(t, -1)}T03:00:00Z`) },
    ],
  })
  await prisma.visit.createMany({
    data: [
      { petId: biscuit.id, date: m(-13), type: 'WELLNESS', reason: 'Annual exam', clinic: 'Maple Street Animal Hospital', veterinarian: 'Dr. Maya Rivera', diagnosis: 'Healthy. Mild tartar.', treatment: 'DHPP booster, heartworm test negative', costCents: 28450 },
      { petId: biscuit.id, date: m(-8), type: 'SICK', reason: 'Red, moist patch on left hip', clinic: 'Maple Street Animal Hospital', veterinarian: 'Dr. Maya Rivera', diagnosis: 'Hot spot (moist dermatitis)', treatment: 'Clipped and cleaned, 14 days of cephalexin, cone', costCents: 16200 },
      { petId: biscuit.id, date: m(-4), type: 'SICK', reason: 'Stiff getting up, slow on stairs', clinic: 'Maple Street Animal Hospital', veterinarian: 'Dr. Maya Rivera', diagnosis: 'Early hip osteoarthritis', treatment: 'Started carprofen, joint supplement, weight goal 70 lb', costCents: 41275, followUpDate: d(9), notes: 'Recheck bloodwork after 4 months on carprofen.' },
    ],
  })
  const lbs = [78.4, 77.9, 76.8, 75.2, 74.1, 73.0, 72.4]
  await prisma.weightEntry.createMany({ data: lbs.map((lb, i) => ({ petId: biscuit.id, date: m(-12 + i * 2), weightKg: lb / 2.20462 })) })
  await prisma.condition.createMany({
    data: [
      { petId: biscuit.id, name: 'Chicken', kind: 'ALLERGY', status: 'ACTIVE', severity: 'MODERATE', reaction: 'Itchy skin and ear infections', onsetDate: m(-40) },
      { petId: biscuit.id, name: 'Hip osteoarthritis', kind: 'CHRONIC', status: 'MANAGED', severity: 'MILD', onsetDate: m(-4), notes: 'On carprofen. Keep weight near 70 lb.' },
      { petId: biscuit.id, name: 'Hot spot, left hip', kind: 'ACUTE', status: 'RESOLVED', onsetDate: m(-8), resolvedDate: toDbDate(addDays(addMonths(t, -8), 16)) },
    ],
  })
  const labDate = m(-4)
  await prisma.labResult.createMany({
    data: [
      { petId: biscuit.id, date: m(-13), panel: 'Chemistry panel', test: 'ALT', value: 48, unit: 'U/L', refLow: 10, refHigh: 125 },
      { petId: biscuit.id, date: m(-13), panel: 'Chemistry panel', test: 'Creatinine', value: 1.1, unit: 'mg/dL', refLow: 0.5, refHigh: 1.8 },
      { petId: biscuit.id, date: labDate, panel: 'Pre-NSAID chemistry', test: 'ALT', value: 141, unit: 'U/L', refLow: 10, refHigh: 125, notes: 'Mildly high. Vet will recheck.' },
      { petId: biscuit.id, date: labDate, panel: 'Pre-NSAID chemistry', test: 'Creatinine', value: 1.2, unit: 'mg/dL', refLow: 0.5, refHigh: 1.8 },
      { petId: biscuit.id, date: labDate, panel: 'Pre-NSAID chemistry', test: 'BUN', value: 18, unit: 'mg/dL', refLow: 7, refHigh: 27 },
      { petId: biscuit.id, date: labDate, panel: 'Pre-NSAID chemistry', test: 'Albumin', value: 2.1, unit: 'g/dL', refLow: 2.3, refHigh: 4.0 },
    ],
  })
  await prisma.reminder.createMany({
    data: [
      { petId: biscuit.id, title: 'Nail trim', dueDate: d(-3), repeat: 'MONTHLY' },
      { petId: biscuit.id, title: 'Order more salmon and rice food', dueDate: d(5), repeat: 'NONE' },
      { petId: biscuit.id, title: 'Groomer appointment', dueDate: d(18), repeat: 'QUARTERLY', notes: 'Sudsy Paws' },
    ],
  })
  await storeDoc(user.id, biscuit.id, 'Rabies certificate', 'VACCINE_CERTIFICATE', m(-34), ['Maple Street Animal Hospital', 'Rabies vaccination certificate (demo)', 'Patient: Biscuit, Golden Retriever', 'Vaccine: Rabies 3 year, lot RB2291', 'Veterinarian: Dr. Maya Rivera'])
  await storeDoc(user.id, biscuit.id, 'Pre-NSAID bloodwork', 'LAB_REPORT', labDate, ['Maple Street Animal Hospital', 'Chemistry panel (demo)', 'ALT 141 U/L (10 to 125) HIGH', 'Creatinine 1.2 mg/dL (0.5 to 1.8)', 'Albumin 2.1 g/dL (2.3 to 4.0) LOW'])
  await storeDoc(user.id, biscuit.id, 'Hip visit invoice', 'INVOICE', m(-4), ['Maple Street Animal Hospital', 'Invoice (demo)', 'Exam, radiographs, bloodwork, carprofen', 'Total: $412.75'])

  // Miso: an indoor cat with a long-term thyroid medication.
  const miso = await prisma.pet.create({
    data: {
      ownerId: user.id, name: 'Miso', species: 'Cat', breed: 'Domestic shorthair', sex: 'FEMALE', neutered: true,
      dateOfBirth: toDbDate(addMonths(t, -158)), color: 'Grey tabby', microchip: '985112009876543', primaryVetId: vet.id,
      feeding: 'Senior wet food, half a can morning and night.', notes: 'Hides under the bed during storms. Pills go in a pill pocket.',
    },
  })
  await prisma.vaccination.createMany({
    data: [
      { petId: miso.id, name: 'Rabies (1 year, PureVax)', dateGiven: m(-11), nextDue: m(1), clinic: 'Maple Street Animal Hospital' },
      { petId: miso.id, name: 'FVRCP', dateGiven: m(-35), nextDue: m(1), clinic: 'Maple Street Animal Hospital' },
    ],
  })
  const methimazole = await prisma.medication.create({ data: { petId: miso.id, name: 'Methimazole', purpose: 'Hyperthyroidism', dose: '2.5 mg', route: 'By mouth', frequency: 'TWICE_DAILY', startDate: m(-9), prescribedBy: 'Dr. Maya Rivera', refillsRemaining: 1 } })
  await prisma.medicationDose.create({ data: { medicationId: methimazole.id, givenAt: new Date() } })
  await prisma.visit.createMany({
    data: [
      { petId: miso.id, date: m(-9), type: 'SICK', reason: 'Weight loss, always hungry', clinic: 'Maple Street Animal Hospital', veterinarian: 'Dr. Maya Rivera', diagnosis: 'Hyperthyroidism', treatment: 'Started methimazole', costCents: 33800 },
      { petId: miso.id, date: m(-6), type: 'DENTAL', reason: 'Dental cleaning', clinic: 'Maple Street Animal Hospital', treatment: 'Cleaning under anesthesia, one extraction', costCents: 61500 },
      { petId: miso.id, date: m(-3), type: 'FOLLOW_UP', reason: 'Thyroid recheck', clinic: 'Maple Street Animal Hospital', diagnosis: 'T4 back in range', costCents: 14500, followUpDate: d(-5) },
    ],
  })
  await prisma.weightEntry.createMany({ data: [9.1, 8.6, 8.9, 9.4, 9.6].map((lb, i) => ({ petId: miso.id, date: m(-12 + i * 3), weightKg: lb / 2.20462 })) })
  await prisma.condition.create({ data: { petId: miso.id, name: 'Hyperthyroidism', kind: 'CHRONIC', status: 'MANAGED', onsetDate: m(-9), notes: 'Methimazole twice a day. T4 recheck every 6 months.' } })
  await prisma.labResult.createMany({
    data: [
      { petId: miso.id, date: m(-9), panel: 'Thyroid', test: 'Total T4', value: 7.8, unit: 'ug/dL', refLow: 0.8, refHigh: 4.7 },
      { petId: miso.id, date: m(-3), panel: 'Thyroid', test: 'Total T4', value: 3.1, unit: 'ug/dL', refLow: 0.8, refHigh: 4.7 },
    ],
  })
  await prisma.reminder.create({ data: { petId: miso.id, title: 'Replace litter box liners', dueDate: d(2), repeat: 'WEEKLY' } })

  console.log(`Seeded demo account ${EMAIL} (password: ${PASSWORD}) with 2 pets.`)
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
