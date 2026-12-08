import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_CSV_ROWS,
  MAX_PASSWORD_BYTES,
  STUDENT_CSV_HEADERS,
  STUDENT_LIMITS,
  parseCsv,
  readStudentCsv,
  validateAccountInput,
  validateDirectoryAction,
  validateStudentCsv,
  validateStudentInput,
} from '../src/features/schoolSetup/validation.js'
import {
  buildCsvImportRequest,
  buildDirectoryRequest,
  buildStudentQuery,
  buildStudentRequest,
  omitImportSecrets,
} from '../src/features/schoolSetup/requests.js'
import {
  createDemoSetup,
  importDemoStudents,
  queryDemoStudents,
  runDemoDirectoryCommand,
  runDemoStudentCommand,
} from '../src/demo/schoolSetupDemo.js'
import { createRuntime, dateKey, formatCurrency } from '../src/config/runtime.js'

const header = STUDENT_CSV_HEADERS.join(',')
const studentInput = {
  studentNumber: '0000103',
  studentName: 'Demo Student C',
  gender: '',
  compoundID: 1,
  departmentID: 11,
  classID: 2402,
}

test('CSV requires the exact ordered header and keeps student numbers as text', () => {
  const directory = createDemoSetup().directory
  const reordered = `${STUDENT_CSV_HEADERS.slice().reverse().join(',')}\n0000103,Student,`
  const reorderedReport = validateStudentCsv(reordered, directory)
  assert.equal(reorderedReport.valid, false)
  assert.deepEqual(reorderedReport.errors, [{
    line: 1,
    message: `Use the exact header row: ${header}.`,
  }])

  const report = readStudentCsv(
    `${header}\n0000103,"Student, ""quoted""",F,1,11,2402,,`,
    directory,
  )
  assert.deepEqual(report.errors, [])
  assert.equal(report.records[0].studentNumber, '0000103')
  assert.equal(report.records[0].studentName, 'Student, "quoted"')
})

test('CSV validates the full batch and returns only line and message errors', () => {
  const directory = createDemoSetup().directory
  const report = validateStudentCsv(
    `${header}\n0000103,Valid,,1,11,2402,only-user,` +
    '\n0000104,Invalid,,1,11,9999,,secret' +
    '\n0000105,Wrong columns,,1,11,2402',
    directory,
  )
  assert.equal(report.valid, false)
  assert.equal(report.rowCount, 3)
  assert.ok(report.errors.length >= 3)
  assert.ok(report.errors.every((error) => Object.keys(error).sort().join(',') === 'line,message'))
  assert.ok(report.errors.some((error) => error.line === 2 && error.message.includes('together')))
  assert.ok(report.errors.some((error) => error.line === 3 && error.message.includes('scope')))
  assert.ok(report.errors.some((error) => error.line === 4 && error.message.includes('columns')))
  assert.equal(JSON.stringify(report.errors).includes('secret'), false)
})

test('student and account validation uses database limits and paired credentials', () => {
  const directory = createDemoSetup().directory
  assert.deepEqual(validateStudentInput(studentInput, directory), [])
  assert.match(
    validateStudentInput({ ...studentInput, studentNumber: '0'.repeat(65) }, directory)[0],
    /64 characters/,
  )
  assert.match(
    validateStudentInput({ ...studentInput, studentName: 'N'.repeat(101) }, directory)[0],
    /100 characters/,
  )
  assert.match(
    validateStudentInput({ ...studentInput, gender: 'G'.repeat(21) }, directory)[0],
    /20 characters/,
  )
  assert.deepEqual(
    validateStudentInput({ ...studentInput, userName: 'u'.repeat(100), password: 'secret' }, directory, { account: true }),
    [],
  )
  assert.match(
    validateStudentInput({ ...studentInput, userName: 'u'.repeat(101), password: 'secret' }, directory, { account: true })[0],
    /100 characters/,
  )
  assert.deepEqual(
    validateStudentInput({ ...studentInput, userName: 'student', password: '' }, directory, { account: true }),
    ['User name and password must be provided together.'],
  )
  assert.deepEqual(
    validateStudentInput({ ...studentInput, userName: '', password: 'secret' }, directory, { account: true }),
    ['User name and password must be provided together.'],
  )
  assert.match(
    validateAccountInput('activate_account', { studentID: 101, userName: 'u'.repeat(101), password: 'secret' })[0],
    /100 characters/,
  )
  assert.deepEqual(STUDENT_LIMITS, {
    studentNumber: 64,
    studentName: 100,
    gender: 20,
    userName: 100,
  })
  assert.equal(MAX_PASSWORD_BYTES, 72)
  assert.deepEqual(
    validateStudentInput({ ...studentInput, userName: 'student', password: 'é'.repeat(37) }, directory, { account: true }),
    [`Password must be ${MAX_PASSWORD_BYTES} UTF-8 bytes or fewer and cannot contain NUL.`],
  )
  assert.deepEqual(
    validateStudentInput({ ...studentInput, userName: 'student', password: 'é'.repeat(36) }, directory, { account: true }),
    [],
  )
  assert.match(
    validateAccountInput('reset_password', { studentID: 101, password: 'x'.repeat(73) })[0],
    /72 UTF-8 bytes/,
  )
  assert.match(
    validateAccountInput('reset_password', { studentID: 101, password: 'bad\0password' })[0],
    /NUL/,
  )
  assert.deepEqual(
    validateStudentInput({ ...studentInput, studentName: '界'.repeat(100) }, directory),
    [],
  )
  assert.match(
    validateStudentInput({ ...studentInput, studentName: '界'.repeat(101) }, directory)[0],
    /100 characters/,
  )
})

test('directory request shapes contain only action fields', () => {
  assert.deepEqual(buildDirectoryRequest('create_campus', {
    areaName: ' North ',
    areaAddress: ['Line 1'],
  }), {
    action: 'create_campus',
    areaName: 'North',
    areaAddress: ['Line 1'],
  })
  assert.deepEqual(buildDirectoryRequest('update_campus', {
    areaID: '1',
    areaName: 'Main',
    areaAddress: [],
  }), {
    action: 'update_campus',
    areaID: 1,
    areaName: 'Main',
    areaAddress: [],
  })
  assert.deepEqual(buildDirectoryRequest('update_department', {
    departmentID: '11',
    compoundID: 1,
    departmentName: 'Computing',
  }), {
    action: 'update_department',
    departmentID: 11,
    departmentName: 'Computing',
  })
  assert.deepEqual(buildDirectoryRequest('delete_class', {
    compoundID: 1,
    departmentID: 11,
    classID: 2401,
  }), {
    action: 'delete_class',
    compoundID: 1,
    departmentID: 11,
    classID: 2401,
  })
})

test('student request shapes preserve student number strings and credentials', () => {
  assert.deepEqual(buildStudentRequest('create_student', {
    ...studentInput,
    studentNumber: '0000103',
    userName: ' student ',
    password: 'secret',
  }), {
    action: 'create_student',
    studentNumber: '0000103',
    studentName: 'Demo Student C',
    compoundID: 1,
    departmentID: 11,
    classID: 2402,
    userName: 'student',
    password: 'secret',
  })
  assert.deepEqual(buildStudentRequest('update_student', {
    studentID: '103',
    ...studentInput,
    userName: 'ignored',
    password: 'ignored',
  }), {
    action: 'update_student',
    studentID: 103,
    studentNumber: '0000103',
    studentName: 'Demo Student C',
    compoundID: 1,
    departmentID: 11,
    classID: 2402,
  })
  assert.deepEqual(buildStudentRequest('activate_account', {
    studentID: '103',
    userName: ' student ',
    password: 'secret',
  }), {
    action: 'activate_account',
    studentID: 103,
    userName: 'student',
    password: 'secret',
  })
  assert.deepEqual(buildStudentRequest('disable_account', { studentID: 103, password: 'ignored' }), {
    action: 'disable_account',
    studentID: 103,
  })
  assert.deepEqual(buildStudentQuery({
    studentNumber: '0000103',
    name: ' Demo ',
    compoundID: '1',
    departmentID: 11,
    classID: '',
  }, 2, 20), {
    page: 2,
    limit: 20,
    studentNumber: '0000103',
    name: 'Demo',
    compoundID: 1,
    departmentID: 11,
  })
})

test('CSV multipart request uses action and file fields only', () => {
  const file = new File(['studentNumber'], 'students.csv', { type: 'text/csv' })
  assert.deepEqual(Object.keys(buildCsvImportRequest(file)), ['action', 'file'])
  assert.equal(buildCsvImportRequest(file).action, 'import_csv')
  assert.equal(buildCsvImportRequest(file).file, file)
  assert.deepEqual(omitImportSecrets({
    created: 1,
    password: 'secret',
    errors: [{ line: 2, message: 'Invalid row.' }],
  }), {
    created: 1,
    errors: [{ line: 2, message: 'Invalid row.' }],
  })
})

test('demo import is atomic and responses never contain passwords', () => {
  const state = createDemoSetup()
  const invalid = `${header}\n0000103,New Student,,1,11,2402,new.student,secret\n0000104,Bad Scope,,1,11,9999,,`
  const failed = importDemoStudents(state, invalid)
  assert.equal(failed.state, state)
  assert.deepEqual(failed.data, {
    created: 0,
    updated: 0,
    skipped: 0,
    errors: failed.data.errors,
  })
  assert.ok(failed.data.errors.length > 0)
  assert.equal(state.students.length, 2)

  const valid = `${header}\n0000103,New Student,,1,11,2402,new.student,secret\n0000101,Demo Student A,,1,11,2401,,`
  const imported = importDemoStudents(state, valid)
  assert.deepEqual(imported.data, { created: 1, updated: 0, skipped: 1, errors: [] })
  assert.equal(imported.state.students.length, 3)
  assert.equal(imported.state.students[2].studentNumber, '0000103')
  assert.equal(JSON.stringify(imported.data).includes('secret'), false)
  assert.equal('password' in imported.state.students[2], false)

  const conflict = importDemoStudents(state, [
    header,
    '0000103,New Student,,1,11,2402,demo.student.a,secret',
    '0000104,Other Student,,1,11,2402,new.student,secret',
  ].join('\n'))
  assert.equal(conflict.state, state)
  assert.deepEqual(conflict.data, {
    created: 0,
    updated: 0,
    skipped: 0,
    errors: conflict.data.errors,
  })
  assert.deepEqual(conflict.data.errors, [{
    line: 2,
    message: 'User name already belongs to another student.',
  }])
  assert.equal(state.students.length, 2)

  const withoutAccount = runDemoStudentCommand(state, 'create_student', {
    ...studentInput,
    studentNumber: '0000105',
  })
  assert.equal(withoutAccount.account, null)
  const activate = importDemoStudents(state, `${header}\n0000105,Demo Student C,,1,11,2402,activated.student,secret`)
  assert.deepEqual(activate.data, { created: 0, updated: 1, skipped: 0, errors: [] })
  assert.equal(activate.state.students[2].accountUserName, 'activated.student')
})

test('demo student and directory operations follow the final contract', () => {
  const state = createDemoSetup()
  const created = runDemoStudentCommand(state, 'create_student', {
    ...studentInput,
    userName: 'demo.student.c',
    password: 'secret',
  })
  assert.deepEqual(created.account, {
    userID: created.student.accountUserID,
    userName: 'demo.student.c',
    enabled: true,
  })
  assert.equal(created.student.studentNumber, '0000103')
  assert.equal(created.student.accountUserName, 'demo.student.c')
  assert.equal(created.student.accountUserID > 0, true)
  assert.equal(JSON.stringify(created).includes('secret'), false)
  const withoutAccount = runDemoStudentCommand(state, 'create_student', {
    ...studentInput,
    studentNumber: '0000104',
  })
  assert.equal(withoutAccount.account, null)
  assert.equal(withoutAccount.student.accountUserName, null)
  assert.equal(withoutAccount.student.accountUserID, null)
  assert.equal(withoutAccount.student.accountEnabled, null)
  assert.throws(
    () => runDemoStudentCommand(state, 'create_student', {
      ...studentInput,
      studentNumber: '0000105',
      userName: 'incomplete.student',
    }),
    /together/,
  )

  const account = runDemoStudentCommand(state, 'disable_account', { studentID: created.student.studentID })
  assert.equal(account.student.accountEnabled, false)
  assert.deepEqual(account.account, {
    userID: created.student.accountUserID,
    userName: 'demo.student.c',
    enabled: false,
  })
  const directory = runDemoDirectoryCommand(state, 'create_class', {
    compoundID: 1,
    departmentID: 11,
    classID: 2403,
  })
  assert.deepEqual(directory, { compoundID: 1, departmentID: 11, classID: 2403 })
  assert.equal(state.directory.classes.some((item) => item.classID === 2403), true)
  assert.deepEqual(validateDirectoryAction('update_department', {
    departmentID: 11,
    departmentName: 'Computing',
  }, state.directory), [])
})

test('student list exposes account fields and system drives currency', () => {
  const state = createDemoSetup()
  const page = queryDemoStudents(state, { studentNumber: '0000101' }, 1, 20)
  assert.deepEqual(page.items[0], {
    studentID: 101,
    studentNumber: '0000101',
    studentName: 'Demo Student A',
    gender: null,
    compoundID: 1,
    departmentID: 11,
    classID: 2401,
    accountEnabled: true,
    accountUserName: 'demo.student.a',
    accountUserID: 1001,
  })
  assert.equal(state.system.currency, 'PHP')
  assert.equal(state.system.timezone, 'Asia/Manila')
  assert.equal(Array.isArray(state.system.checks), true)
  assert.deepEqual(state.system.checks.map((check) => [check.name, check.status]), [
    ['schema', 'ok'],
    ['columns', 'ok'],
    ['instanceSchool', 'ok'],
    ['uploads', 'ok'],
    ['jwtSecret', 'ok'],
    ['publicBaseURL', 'ok'],
    ['backups', 'ok'],
    ['quoteCurrency', 'ok'],
  ])
  assert.match(formatCurrency(1200, createRuntime(state.system)), /PHP|₱/)
  assert.match(formatCurrency(1200, createRuntime(state.system), 'en', 'USD'), /USD|\$/)
  assert.match(formatCurrency(1200, createRuntime(state.system), 'en', 'invalid'), /PHP|₱/)
  assert.equal(dateKey('2026-12-08T16:30:00Z', createRuntime(state.system)), '2026-12-09')
})

test('CSV keeps whitespace errors, duplicate user names and row limits atomic', () => {
  const directory = createDemoSetup().directory
  const whitespace = validateStudentCsv(`${header}\n 0000103,Student,,1,11,2402,,`, directory)
  assert.equal(whitespace.valid, false)
  assert.ok(whitespace.errors.some((error) => error.line === 2 && error.message.includes('spaces')))

  const duplicate = validateStudentCsv([
    header,
    '0000103,Student A,,1,11,2402,same.user,secret',
    '0000104,Student B,,1,11,2402,same.user,secret',
  ].join('\n'), directory)
  assert.equal(duplicate.valid, false)
  assert.ok(duplicate.errors.some((error) => error.line === 3 && error.message.includes('duplicated')))

  const oversized = [
    header,
    ...Array.from({ length: MAX_CSV_ROWS + 1 }, (_, index) =>
      `${String(index).padStart(7, '0')},Student,,1,11,2402,,`),
  ].join('\n')
  const report = validateStudentCsv(oversized, directory)
  assert.equal(report.rowCount, MAX_CSV_ROWS + 1)
  assert.ok(report.errors.some((error) => error.line === MAX_CSV_ROWS + 2 && error.message.includes('10000')))
})

test('CSV parser accepts quoted newlines and rejects malformed quotes', () => {
  assert.deepEqual(parseCsv('a,"line 1\nline 2"\r\nb,c').map((row) => row.values), [
    ['a', 'line 1\nline 2'],
    ['b', 'c'],
  ])
  assert.throws(() => parseCsv('a,"unterminated'), /not closed/)
  assert.deepEqual(validateStudentCsv('a,b\n1,"unterminated', createDemoSetup().directory).errors, [{
    line: 2,
    message: 'A quoted field is not closed.',
  }])
})

test('full class scope values resolve to separate request filters', () => {
  assert.deepEqual(buildStudentQuery({ classID: '2/12/2401' }, 1, 20), {
    page: 1,
    limit: 20,
    compoundID: 2,
    departmentID: 12,
    classID: 2401,
  })
  assert.deepEqual(buildDirectoryRequest('delete_class', { classID: '2/12/2401' }), {
    action: 'delete_class',
    compoundID: 2,
    departmentID: 12,
    classID: 2401,
  })
})
