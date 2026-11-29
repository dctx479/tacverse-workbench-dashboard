export function authConfiguration(value='') {
  const passwordHash=value.trim().toLowerCase()
  if(passwordHash&&!/^[a-f0-9]{64}$/.test(passwordHash))throw new Error('WORKBENCH_PASSWORD_HASH must be a 64-character SHA-256 hash')
  return {enabled:!!passwordHash,passwordHash,validDays:7}
}
