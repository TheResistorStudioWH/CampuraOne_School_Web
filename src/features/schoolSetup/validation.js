export const STUDENT_CSV_HEADERS = [
  'studentNumber',
  'studentName',
  'gender',
  'compoundID',
  'departmentID',
  'classID',
  'userName',
  'password',
]

export const MAX_CSV_BYTES = 10 * 1024 * 1024
export const MAX_CSV_ROWS = 10000
export const MAX_PASSWORD_BYTES = 72
export const STUDENT_LIMITS = {
  studentNumber: 64,
  studentName: 100,
  gender: 20,
  userName: 100,
}

function rowError(line, message) {
  return { line, message }
}

function parseError(line, message) {
  return Object.assign(new Error(message), { line })
}

function characterCount(value) {
  return Array.from(String(value)).length
}

export function isValidPassword(value) {
  const password = String(value ?? '')
  if (!password || password.includes('\0')) return false
  return new TextEncoder().encode(password).length <= MAX_PASSWORD_BYTES
}

export function toPositiveID(value) {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null
  }
  const text = String(value ?? '').trim()
  if (!/^\d+$/.test(text)) return null
  const number = Number(text)
  return Number.isSafeInteger(number) && number > 0 ? number : null
}

export function scopeExists(directory, scope) {
  const compoundID = toPositiveID(scope?.compoundID)
  const departmentID = toPositiveID(scope?.departmentID)
  const classID = toPositiveID(scope?.classID)
  if (!compoundID || !departmentID || !classID) return false
  return Boolean(
    directory?.classes?.some(
      (item) =>
        toPositiveID(item.compoundID) === compoundID &&
        toPositiveID(item.departmentID) === departmentID &&
        toPositiveID(item.classID) === classID,
    ),
  )
}

// RFC 4180 style reader. Values stay strings so leading zeros survive parsing.
export function parseCsv(text) {
  if (typeof text !== 'string') throw new TypeError('CSV content must be text.')
  const source = text.replace(/^\uFEFF/, '')
  const rows = []
  let values = []
  let field = ''
  let quoted = false
  let closed = false
  let line = 1
  let rowLine = 1

  const pushRow = () => {
    rows.push({ line: rowLine, values: [...values, field] })
    values = []
    field = ''
    closed = false
  }

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
          closed = true
        }
      } else {
        if (character === '\n') line += 1
        field += character
      }
      continue
    }

    if (closed && character !== ',' && character !== '\n' && character !== '\r') {
      throw parseError(line, 'Unexpected content after a quoted field.')
    }
    if (character === '"') {
      if (field) throw parseError(line, 'A quoted field must start with a quote.')
      quoted = true
    } else if (character === ',') {
      values.push(field)
      field = ''
      closed = false
    } else if (character === '\r') {
      if (source[index + 1] === '\n') index += 1
      pushRow()
      line += 1
      rowLine = line
    } else if (character === '\n') {
      pushRow()
      line += 1
      rowLine = line
    } else {
      field += character
    }
  }

  if (quoted) throw parseError(rowLine, 'A quoted field is not closed.')
  if (field || values.length) pushRow()
  return rows
}

// Returns parsed student records together with every problem found in the file.
// Records carry a password only while this function's result is in scope.
export function readStudentCsv(text, directory) {
  const result = { headers: [], records: [], errors: [], warnings: [], rowCount: 0 }
  let parsed
  try {
    parsed = parseCsv(text)
  } catch (error) {
    result.errors.push(rowError(error.line ?? 1, error.message))
    return result
  }

  const headerRow = parsed.find((row) => row.values.some((value) => value.trim()))
  if (!headerRow) {
    result.errors.push(rowError(1, 'The CSV file is empty.'))
    return result
  }

  const headers = headerRow.values.map((value) => value.trim())
  result.headers = headers
  if (headers.length !== STUDENT_CSV_HEADERS.length ||
      headers.some((header, index) => header !== STUDENT_CSV_HEADERS[index])) {
    result.errors.push(
      rowError(
        headerRow.line,
        `Use the exact header row: ${STUDENT_CSV_HEADERS.join(',')}.`,
      ),
    )
    return result
  }

  const indexes = new Map(STUDENT_CSV_HEADERS.map((header, index) => [header, index]))
  result.warnings.push('Password values are sent to the server and are never kept by this page.')

  const dataRows = parsed.filter(
    (row) => row.line > headerRow.line && row.values.some((value) => value.trim()),
  )
  result.rowCount = dataRows.length
  if (!dataRows.length) result.errors.push(rowError(headerRow.line, 'The CSV has no student rows.'))
  if (dataRows.length > MAX_CSV_ROWS) {
    result.errors.push(rowError(
      dataRows[MAX_CSV_ROWS].line,
      `The CSV has more than ${MAX_CSV_ROWS} student rows.`,
    ))
  }
  const studentNumbers = new Set()
  const userNames = new Set()
  for (const row of dataRows.slice(0, MAX_CSV_ROWS)) {
    if (row.values.length !== headerRow.values.length) {
      result.errors.push(
        rowError(
          row.line,
          `Expected ${headerRow.values.length} columns but found ${row.values.length}.`,
        ),
      )
      continue
    }
    const value = (header) => row.values[indexes.get(header)] ?? ''
    const record = {
      line: row.line,
      studentNumber: value('studentNumber'),
      studentName: value('studentName').trim(),
      gender: value('gender').trim(),
      compoundID: value('compoundID').trim(),
      departmentID: value('departmentID').trim(),
      classID: value('classID').trim(),
      userName: value('userName').trim(),
      password: value('password'),
    }
    const problems = []
    if (!record.studentNumber.trim()) problems.push('Student number is required.')
    else if (record.studentNumber !== record.studentNumber.trim()) {
      problems.push('Student number cannot start or end with spaces.')
    } else if (characterCount(record.studentNumber) > STUDENT_LIMITS.studentNumber) {
      problems.push(`Student number must be ${STUDENT_LIMITS.studentNumber} characters or fewer.`)
    } else if (studentNumbers.has(record.studentNumber)) {
      problems.push(`Student number "${record.studentNumber}" is duplicated.`)
    } else {
      studentNumbers.add(record.studentNumber)
    }
    if (!record.studentName) problems.push('Student name is required.')
    else if (characterCount(record.studentName) > STUDENT_LIMITS.studentName) {
      problems.push(`Student name must be ${STUDENT_LIMITS.studentName} characters or fewer.`)
    }
    if (characterCount(record.gender) > STUDENT_LIMITS.gender) {
      problems.push(`Gender must be ${STUDENT_LIMITS.gender} characters or fewer.`)
    }
    if (Boolean(record.userName) !== Boolean(record.password)) {
      problems.push('User name and password must be provided together.')
    }
    if (characterCount(record.userName) > STUDENT_LIMITS.userName) {
      problems.push(`User name must be ${STUDENT_LIMITS.userName} characters or fewer.`)
    }
    if (record.password && !isValidPassword(record.password)) {
      problems.push(`Password must be ${MAX_PASSWORD_BYTES} UTF-8 bytes or fewer and cannot contain NUL.`)
    }
    if (record.userName) {
      if (userNames.has(record.userName)) problems.push(`User name "${record.userName}" is duplicated.`)
      else userNames.add(record.userName)
    }
    if (!scopeExists(directory, record)) {
      problems.push('The compound, department and class scope does not exist.')
    }
    if (problems.length) {
      for (const message of problems) result.errors.push(rowError(row.line, message))
      continue
    }
    result.records.push(record)
  }
  return result
}

export function validateStudentCsv(text, directory) {
  const { headers, errors, warnings, rowCount } = readStudentCsv(text, directory)
  return { valid: errors.length === 0, rowCount, headers, warnings, errors }
}

export function validateCsvFile(file) {
  if (!file) throw new Error('Choose a CSV file.')
  if (!/\.csv$/i.test(file.name || '')) throw new Error('Choose a file with the .csv extension.')
  if (!file.size) throw new Error('The CSV file is empty.')
  if (file.size > MAX_CSV_BYTES) throw new Error('The CSV file must be 10 MiB or smaller.')
}

export async function readUtf8File(file) {
  const bytes = await file.arrayBuffer()
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new Error('The CSV file must be valid UTF-8 text.')
  }
}

export function validateStudentInput(input, directory, { account = false } = {}) {
  const errors = []
  const studentNumber = String(input.studentNumber ?? '')
  const studentName = String(input.studentName ?? '').trim()
  const gender = String(input.gender ?? '').trim()
  const userName = String(input.userName ?? '').trim()

  if (!studentNumber.trim()) errors.push('Student number is required.')
  else if (studentNumber !== studentNumber.trim()) {
    errors.push('Student number cannot start or end with spaces.')
  } else if (characterCount(studentNumber) > STUDENT_LIMITS.studentNumber) {
    errors.push(`Student number must be ${STUDENT_LIMITS.studentNumber} characters or fewer.`)
  }
  if (!studentName) errors.push('Student name is required.')
  else if (characterCount(studentName) > STUDENT_LIMITS.studentName) {
    errors.push(`Student name must be ${STUDENT_LIMITS.studentName} characters or fewer.`)
  }
  if (characterCount(gender) > STUDENT_LIMITS.gender) {
    errors.push(`Gender must be ${STUDENT_LIMITS.gender} characters or fewer.`)
  }
  if (!scopeExists(directory, input)) {
    errors.push('Choose an existing compound, department and class.')
  }
  if (characterCount(userName) > STUDENT_LIMITS.userName) {
    errors.push(`User name must be ${STUDENT_LIMITS.userName} characters or fewer.`)
  }
  if (account && Boolean(input.password) !== Boolean(userName)) {
    errors.push('User name and password must be provided together.')
  }
  if (account && input.password && !isValidPassword(input.password)) {
    errors.push(`Password must be ${MAX_PASSWORD_BYTES} UTF-8 bytes or fewer and cannot contain NUL.`)
  }
  return errors
}

export function validateAccountInput(action, input) {
  const errors = []
  if (!toPositiveID(input.studentID)) errors.push('Choose a student.')
  if (action === 'activate_account') {
    if (!String(input.userName ?? '').trim()) errors.push('User name is required.')
    else if (characterCount(String(input.userName).trim()) > STUDENT_LIMITS.userName) {
      errors.push(`User name must be ${STUDENT_LIMITS.userName} characters or fewer.`)
    }
    if (!input.password) errors.push('Password is required.')
    else if (!isValidPassword(input.password)) {
      errors.push(`Password must be ${MAX_PASSWORD_BYTES} UTF-8 bytes or fewer and cannot contain NUL.`)
    }
  }
  if (action === 'reset_password') {
    if (!input.password) errors.push('Password is required.')
    else if (!isValidPassword(input.password)) {
      errors.push(`Password must be ${MAX_PASSWORD_BYTES} UTF-8 bytes or fewer and cannot contain NUL.`)
    }
  }
  return errors
}

export function validateDirectoryAction(action, input, directory) {
  const errors = []
  const name = String(
    input.compoundName ?? input.departmentName ?? input.areaName ?? '',
  ).trim()
  const needsName = [
    'create_campus',
    'update_campus',
    'create_compound',
    'update_compound',
    'create_department',
    'update_department',
  ].includes(action)
  if (needsName && !name) errors.push('Name is required.')
  if (needsName && characterCount(name) > 100) errors.push('Name must be 100 characters or fewer.')

  if (action === 'create_campus' || action === 'update_campus') {
    const address = action === 'create_campus' && input.areaAddress === undefined
      ? []
      : input.areaAddress
    if (!Array.isArray(address)) errors.push('Campus address must be a list of address lines.')
    else if (address.length > 10) errors.push('Campus address can contain at most 10 lines.')
    else if (address.some((line) => typeof line !== 'string' || characterCount(line) > 200)) {
      errors.push('Each campus address line must be 200 characters or fewer.')
    }
  }
  if (action === 'update_campus' && !toPositiveID(input.areaID)) errors.push('Choose a campus.')
  if (action === 'update_compound' && !toPositiveID(input.compoundID)) {
    errors.push('Choose a compound.')
  }
  if (action === 'update_department' && !toPositiveID(input.departmentID)) {
    errors.push('Choose a department.')
  }
  if (action === 'create_department' && !toPositiveID(input.compoundID)) {
    errors.push('Choose a compound.')
  }
  if (action === 'create_class') {
    const compoundID = toPositiveID(input.compoundID)
    const departmentID = toPositiveID(input.departmentID)
    const classID = toPositiveID(input.classID)
    if (!compoundID || !departmentID || !classID) {
      errors.push('Choose a compound and department, then enter a class ID.')
    } else if (!directory.departments?.some(
      (item) =>
        toPositiveID(item.departmentID) === departmentID &&
        toPositiveID(item.compoundID) === compoundID,
    )) {
      errors.push('The selected department does not belong to the compound.')
    } else if (scopeExists(directory, input)) {
      errors.push('This class already exists in the selected department.')
    }
  }
  if (action === 'delete_class' && !scopeExists(directory, input)) {
    errors.push('Choose an existing compound, department and class.')
  }
  return errors
}

export function addressLines(value) {
  return String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

export function accountState(value) {
  if (value === true || value === 1 || value === '1') return 'enabled'
  if (value === false || value === 0 || value === '0') return 'disabled'
  return 'none'
}

export function importErrorText(error) {
  if (typeof error === 'string') return error
  if (!error || typeof error !== 'object') return 'Unknown import error.'
  const line = error.line ?? error.row ?? error.studentNumber
  const message = error.message ?? error.error ?? JSON.stringify(error)
  return line === undefined || line === null ? String(message) : `Line ${line}: ${message}`
}
