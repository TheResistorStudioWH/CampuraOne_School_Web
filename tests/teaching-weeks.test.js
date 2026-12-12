import test from 'node:test'
import assert from 'node:assert/strict'
import { teachingWeeks } from '../src/components/teachingWeeks.js'

test('school weeks start on the configured Monday and end at the term boundary', () => {
  assert.deepEqual(teachingWeeks({ firstMonday: '2026-12-28', endDate: '2027-01-05' }), [
    { start: '2026-12-28', end: '2027-01-03' },
    { start: '2027-01-04', end: '2027-01-05' },
  ])
  assert.equal(teachingWeeks({ firstMonday: '2026-09-07', endDate: '2027-01-31' }).length, 21)
})

test('calendar does not invent a teaching period for missing or reversed dates', () => {
  assert.deepEqual(teachingWeeks(null), [])
  assert.deepEqual(teachingWeeks({ firstMonday: '2026-12-28' }), [])
  assert.deepEqual(teachingWeeks({ firstMonday: '2026-12-28', endDate: '2026-12-27' }), [])
})
