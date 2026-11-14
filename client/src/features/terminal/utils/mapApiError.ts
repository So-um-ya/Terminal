/** Map raw HTTP status / error codes to TERMINAL-language messages */
export function mapApiError(err: any): { code: string; message: string; hint?: string } {
  const status = err?.response?.status;
  const serverMsg = err?.response?.data?.error || err?.response?.data?.message || '';

  if (!status && !err?.response) {
    return { code: 'NETWORK_OFFLINE', message: 'Unable to reach TERMINAL network.', hint: 'Check your connection and retry.' };
  }

  switch (status) {
    case 400: return { code: 'INVALID_INPUT', message: serverMsg || 'Input validation failed.', hint: 'Review the fields and try again.' };
    case 401: return { code: 'ACCESS_DENIED', message: 'Authentication credentials invalid or expired.', hint: 'Re-authenticate and try again.' };
    case 403: return { code: 'OPERATION_NOT_AUTHORIZED', message: serverMsg || 'You do not have permission for this action.', hint: 'Contact your Game Master.' };
    case 404: return { code: 'RESOURCE_NOT_FOUND', message: serverMsg || 'The requested resource does not exist.', hint: 'Verify the handle, code, or path.' };
    case 409: return { code: 'CONFLICT', message: serverMsg || 'This resource already exists or is in conflict.', hint: undefined };
    case 422: return { code: 'INVALID_INPUT', message: serverMsg || 'The submitted data is malformed.', hint: 'Check all fields and retry.' };
    case 429: return { code: 'RATE_LIMITED', message: 'Too many requests. Slow down.', hint: 'Wait a moment before retrying.' };
    default:
      if (status >= 500) return { code: 'TERMINAL_SERVICE_ERROR', message: 'An internal system failure occurred.', hint: 'Try again. If persists, contact Admin.' };
      return { code: 'UNKNOWN_ERROR', message: serverMsg || 'An unexpected error occurred.', hint: undefined };
  }
}
