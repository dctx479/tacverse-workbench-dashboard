$ErrorActionPreference = 'Stop'
$taskSecurePassword = Read-Host 'Page access password' -AsSecureString
$taskPasswordPointer = [IntPtr]::Zero
$taskHasher = [System.Security.Cryptography.SHA256]::Create()
try {
    $taskPasswordPointer = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($taskSecurePassword)
    $taskPlainPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($taskPasswordPointer)
    if ([string]::IsNullOrWhiteSpace($taskPlainPassword)) {
        throw 'Password must not be empty or whitespace.'
    }
    $taskHashBytes = $taskHasher.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($taskPlainPassword))
    [System.BitConverter]::ToString($taskHashBytes).Replace('-', '').ToLowerInvariant()
} finally {
    if ($taskPasswordPointer -ne [IntPtr]::Zero) {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($taskPasswordPointer)
    }
    $taskPlainPassword = $null
    $taskHasher.Dispose()
    $taskSecurePassword.Dispose()
}
