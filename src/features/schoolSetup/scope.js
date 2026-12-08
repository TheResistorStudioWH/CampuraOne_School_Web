export function scopeKey(scope) {
  return `${scope.compoundID}/${scope.departmentID}/${scope.classID}`
}

export function scopeLabel(scope, directory) {
  const compound = directory.compounds.find((item) => item.compoundID === scope.compoundID)
  const department = directory.departments.find((item) => item.departmentID === scope.departmentID)
  return `${compound?.compoundName || 'Unknown compound'} · ${department?.departmentName || 'Unknown department'} · Class ${scope.classID}`
}
