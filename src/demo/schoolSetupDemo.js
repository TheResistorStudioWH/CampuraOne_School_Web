import { translateUi } from '../localization.js'
import {
  readStudentCsv,
  scopeExists,
  toPositiveID,
  validateAccountInput,
  validateDirectoryAction,
  validateStudentInput,
} from '../features/schoolSetup/validation.js'

const fail = (message) => {
  throw new Error(message)
}

const nextID = (items, key) => Math.max(0, ...items.map((item) => Number(item[key]) || 0)) + 1

const sameID = (left, right) => toPositiveID(left) === toPositiveID(right)

export function createDemoSetup() {
  return {
    directory: {
      campuses: [
        {
          areaID: 1,
          areaName: translateUi('主校区'),
          areaAddress: [translateUi('示例省'), translateUi('示例市'), translateUi('校园路')],
        },
      ],
      compounds: [
        { compoundID: 1, compoundName: translateUi('主院区') },
        { compoundID: 2, compoundName: translateUi('北院区') },
      ],
      departments: [
        { departmentID: 11, compoundID: 1, departmentName: translateUi('计算机系') },
        { departmentID: 12, compoundID: 2, departmentName: translateUi('商学系') },
      ],
      classes: [
        { compoundID: 1, departmentID: 11, classID: 2401 },
        { compoundID: 1, departmentID: 11, classID: 2402 },
        { compoundID: 2, departmentID: 12, classID: 2401 },
      ],
    },
    students: [
      {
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
      },
      {
        studentID: 102,
        studentNumber: '0000102',
        studentName: 'Demo Student B',
        gender: null,
        compoundID: 2,
        departmentID: 12,
        classID: 2401,
        accountEnabled: false,
        accountUserName: 'demo.student.b',
        accountUserID: 1002,
      },
    ],
    system: {
      status: 'ok',
      version: 'demo',
      schoolID: 1,
      timezone: 'Asia/Manila',
      currency: 'PHP',
      publicBaseURL: 'https://demo.school.invalid',
      license: {
        status: 'demo',
        expiresAt: null,
        features: ['school-setup'],
      },
      database: 'ok',
      uploads: 'ok',
      migration: 'ok',
      checks: [
        { name: 'schema', status: 'ok', details: [] },
        { name: 'columns', status: 'ok', details: [] },
        { name: 'instanceSchool', status: 'ok', details: [{ schoolID: 1 }] },
        { name: 'uploads', status: 'ok', details: [{ path: 'uploads' }] },
        { name: 'jwtSecret', status: 'ok', details: [] },
        { name: 'publicBaseURL', status: 'ok', details: [{ url: 'https://demo.school.invalid' }] },
        { name: 'backups', status: 'ok', details: [{ path: 'backups' }] },
        { name: 'quoteCurrency', status: 'ok', details: [{ expected: 'PHP', default: 'PHP' }] },
      ],
    },
  }
}

function studentScope(input) {
  return {
    compoundID: toPositiveID(input.compoundID),
    departmentID: toPositiveID(input.departmentID),
    classID: toPositiveID(input.classID),
  }
}

function publicStudent(student) {
  return Object.fromEntries(
    Object.entries(student).filter(([key]) => key !== 'password'),
  )
}

function accountState(student) {
  if (!student.accountUserName) return null
  return {
    userID: student.accountUserID,
    userName: student.accountUserName,
    enabled: Boolean(student.accountEnabled),
  }
}

function assertUniqueStudentNumber(state, studentNumber, studentID = 0) {
  if (state.students.some(
    (student) => student.studentNumber === studentNumber && !sameID(student.studentID, studentID),
  )) {
    fail(`Student number "${studentNumber}" already exists.`)
  }
}

function assertUserName(state, userName, studentID = 0) {
  if (state.students.some(
    (student) => student.accountUserName === userName && !sameID(student.studentID, studentID),
  )) {
    fail(`User name "${userName}" is already in use.`)
  }
}

export function runDemoDirectoryCommand(state, action, input) {
  const directory = state.directory
  const errors = validateDirectoryAction(action, input, directory)
  if (errors.length) fail(errors[0])
  let data

  if (action === 'create_campus') {
    data = {
      areaID: nextID(directory.campuses, 'areaID'),
      areaName: input.areaName.trim(),
      areaAddress: input.areaAddress || [],
    }
    directory.campuses.push(data)
  } else if (action === 'update_campus') {
    const campus = directory.campuses.find((item) => sameID(item.areaID, input.areaID))
    if (!campus) fail('Campus not found.')
    campus.areaName = input.areaName.trim()
    campus.areaAddress = input.areaAddress
    data = campus
  } else if (action === 'create_compound') {
    data = {
      compoundID: nextID(directory.compounds, 'compoundID'),
      compoundName: input.compoundName.trim(),
    }
    directory.compounds.push(data)
  } else if (action === 'update_compound') {
    const compound = directory.compounds.find((item) => sameID(item.compoundID, input.compoundID))
    if (!compound) fail('Compound not found.')
    compound.compoundName = input.compoundName.trim()
    data = compound
  } else if (action === 'create_department') {
    data = {
      departmentID: nextID(directory.departments, 'departmentID'),
      compoundID: toPositiveID(input.compoundID),
      departmentName: input.departmentName.trim(),
    }
    directory.departments.push(data)
  } else if (action === 'update_department') {
    const department = directory.departments.find(
      (item) => sameID(item.departmentID, input.departmentID),
    )
    if (!department) fail('Department not found.')
    department.departmentName = input.departmentName.trim()
    data = department
  } else if (action === 'create_class') {
    data = studentScope(input)
    directory.classes.push(data)
  } else if (action === 'delete_class') {
    const scope = studentScope(input)
    const referenced = state.students.some((student) =>
      sameID(student.compoundID, scope.compoundID) &&
      sameID(student.departmentID, scope.departmentID) &&
      sameID(student.classID, scope.classID))
    if (referenced) fail('Move or delete the students in this class first.')
    const timetableReferenced = state.timetables?.some((table) =>
      sameID(table.compoundID, scope.compoundID) &&
      sameID(table.departmentID, scope.departmentID) &&
      sameID(table.classID, scope.classID))
    if (timetableReferenced) fail('This class is referenced by a timetable.')
    directory.classes = directory.classes.filter((item) =>
      !(sameID(item.compoundID, scope.compoundID) &&
        sameID(item.departmentID, scope.departmentID) &&
        sameID(item.classID, scope.classID)))
    state.directory = directory
    data = scope
  } else {
    fail('Unsupported directory action.')
  }
  return data
}

export function runDemoStudentCommand(state, action, input) {
  const directory = state.directory
  let data

  if (action === 'create_student') {
    const errors = validateStudentInput(input, directory, { account: true })
    if (errors.length) fail(errors[0])
    assertUniqueStudentNumber(state, input.studentNumber)
    const userName = String(input.userName ?? '').trim()
    if (userName) assertUserName(state, userName)
    const student = {
      studentID: nextID(state.students, 'studentID'),
      studentNumber: input.studentNumber,
      studentName: input.studentName.trim(),
      gender: String(input.gender ?? '').trim() || null,
      ...studentScope(input),
      accountEnabled: userName ? true : null,
      accountUserName: userName || null,
      accountUserID: userName ? nextID(state.students, 'accountUserID') : null,
    }
    state.students.push(student)
    data = {
      student: publicStudent(student),
      account: accountState(student),
    }
  } else if (action === 'update_student') {
    const student = state.students.find((item) => sameID(item.studentID, input.studentID))
    if (!student) fail('Student not found.')
    const errors = validateStudentInput(input, directory)
    if (errors.length) fail(errors[0])
    assertUniqueStudentNumber(state, input.studentNumber, student.studentID)
    Object.assign(student, {
      studentNumber: input.studentNumber,
      studentName: input.studentName.trim(),
      gender: String(input.gender ?? '').trim() || null,
      ...studentScope(input),
    })
    data = { student: publicStudent(student) }
  } else {
    const errors = validateAccountInput(action, input)
    if (errors.length) fail(errors[0])
    const student = state.students.find((item) => sameID(item.studentID, input.studentID))
    if (!student) fail('Student not found.')

    if (action === 'activate_account') {
      if (student.accountUserName) fail('This student already has an account.')
      const userName = input.userName.trim()
      assertUserName(state, userName, student.studentID)
      student.accountUserName = userName
      student.accountUserID = student.accountUserID || nextID(state.students, 'accountUserID')
      student.accountEnabled = true
      data = { student: publicStudent(student), account: accountState(student) }
    } else if (action === 'reset_password') {
      if (!student.accountUserName) fail('This student does not have an account.')
      data = { student: publicStudent(student), account: accountState(student) }
    } else if (action === 'disable_account') {
      if (!student.accountUserName) fail('This student does not have an account.')
      student.accountEnabled = false
      data = { student: publicStudent(student), account: accountState(student) }
    } else if (action === 'enable_account') {
      if (!student.accountUserName) fail('This student does not have an account.')
      student.accountEnabled = true
      data = { student: publicStudent(student), account: accountState(student) }
    } else {
      fail('Unsupported student action.')
    }
  }
  return data
}

export function queryDemoStudents(state, filters = {}, page = 1, limit = 20) {
  const studentNumber = String(filters.studentNumber ?? '')
  const name = String(filters.name ?? '').trim().toLocaleLowerCase()
  const rows = state.students.filter((student) => {
    if (studentNumber && student.studentNumber !== studentNumber) return false
    if (name && !student.studentName.toLocaleLowerCase().includes(name)) return false
    if (filters.compoundID && !sameID(student.compoundID, filters.compoundID)) return false
    if (filters.departmentID && !sameID(student.departmentID, filters.departmentID)) return false
    if (filters.classID && !sameID(student.classID, filters.classID)) return false
    return true
  })
  const safePage = Math.max(1, Number(page) || 1)
  const safeLimit = Math.max(1, Number(limit) || 20)
  const start = (safePage - 1) * safeLimit
  return {
    items: rows.slice(start, start + safeLimit).map(publicStudent),
    total: rows.length,
    page: safePage,
    limit: safeLimit,
  }
}

export function importDemoStudents(state, text) {
  const parsed = readStudentCsv(text, state.directory)
  const errors = [...parsed.errors]
  for (const record of parsed.records) {
    const student = state.students.find(
      (item) => item.studentNumber === record.studentNumber,
    )
    if (!record.userName) continue
    const owner = state.students.find(
      (item) => item.accountUserName === record.userName,
    )
    if (owner && (!student || !sameID(owner.studentID, student.studentID))) {
      errors.push({ line: record.line, message: 'User name already belongs to another student.' })
    }
    if (student?.accountUserName && student.accountUserName !== record.userName) {
      errors.push({
        line: record.line,
        message: 'Student already has a different account user name.',
      })
    }
  }
  if (errors.length) {
    return {
      data: { created: 0, updated: 0, skipped: 0, errors },
      state,
    }
  }

  const next = structuredClone(state)
  const result = { created: 0, updated: 0, skipped: 0, errors: [] }
  for (const record of parsed.records) {
    const existing = next.students.find(
      (student) => student.studentNumber === record.studentNumber,
    )
    const scope = studentScope(record)
    if (!existing) {
      const userName = record.userName || null
      if (userName) assertUserName(next, userName)
      next.students.push({
        studentID: nextID(next.students, 'studentID'),
        studentNumber: record.studentNumber,
        studentName: record.studentName,
        gender: record.gender || null,
        ...scope,
        accountEnabled: userName ? true : null,
        accountUserName: userName || null,
        accountUserID: userName ? nextID(next.students, 'accountUserID') : null,
      })
      result.created += 1
      continue
    }

    const changed = existing.studentName !== record.studentName ||
      (existing.gender || '') !== record.gender ||
      !sameID(existing.compoundID, scope.compoundID) ||
      !sameID(existing.departmentID, scope.departmentID) ||
      !sameID(existing.classID, scope.classID)
    let updated = changed
    if (changed) {
      Object.assign(existing, {
        studentName: record.studentName,
        gender: record.gender || null,
        ...scope,
      })
    }
    if (record.userName && !existing.accountUserName) {
      existing.accountUserName = record.userName
      existing.accountUserID = existing.accountUserID || nextID(next.students, 'accountUserID')
      existing.accountEnabled = true
      updated = true
    }
    if (updated) result.updated += 1
    else result.skipped += 1
  }
  return { data: result, state: next }
}

export function demoScopeExists(directory, scope) {
  return scopeExists(directory, scope)
}
