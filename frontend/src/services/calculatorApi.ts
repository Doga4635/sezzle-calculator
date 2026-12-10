import type {
  CalculationErrorResponse,
  CalculationRequest,
  CalculationResponse,
} from '../types/calculator';

const baseUrl = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');
const requestTimeoutMs = 8000;

export class CalculatorApiError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'CalculatorApiError';
    this.code = code;
  }
}

function isApiErrorResponse(body: unknown): body is CalculationErrorResponse {
  if (typeof body !== 'object' || body === null || !('error' in body)) return false;
  const { error } = body;
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message.trim() !== ''
  );
}

function isCalculationResponse(
  body: unknown,
  operation: CalculationRequest['operation'],
): body is CalculationResponse {
  return (
    typeof body === 'object' &&
    body !== null &&
    'operation' in body &&
    body.operation === operation &&
    'result' in body &&
    typeof body.result === 'number' &&
    Number.isFinite(body.result) &&
    'expression' in body &&
    typeof body.expression === 'string'
  );
}

export async function calculate(
  request: CalculationRequest,
  signal?: AbortSignal,
): Promise<CalculationResponse> {
  signal?.throwIfAborted();
  const controller = new AbortController();
  const cancel = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', cancel, { once: true });
  const timeout = window.setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetch(`${baseUrl}/api/v1/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    const body: unknown = await response.json().catch(() => undefined);
    controller.signal.throwIfAborted();

    if (!response.ok) {
      if (isApiErrorResponse(body)) {
        throw new CalculatorApiError(body.error.code, body.error.message);
      }
      throw new CalculatorApiError('HTTP_ERROR', 'The calculator service could not complete the request.');
    }
    if (!isCalculationResponse(body, request.operation)) {
      throw new CalculatorApiError('INVALID_RESPONSE', 'The calculator service returned an unexpected response.');
    }
    return body;
  } catch (error) {
    signal?.throwIfAborted();
    if (controller.signal.aborted) {
      throw new CalculatorApiError('TIMEOUT', 'The calculation took too long. Please try again.');
    }
    if (error instanceof CalculatorApiError) throw error;
    throw new CalculatorApiError('NETWORK_ERROR', 'Could not reach the calculator service. Please try again.');
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}
