import type { NextFunction, Request, Response } from 'express';
import type { FieldError } from '../../../shared/validation/result.js';

/**
 * Formato estável de erro do backend: `{ status, code, message, fields? }`.
 * O cliente converte em erro tipado e nomeia a ação que falhou na tela.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: FieldError[];

  constructor(status: number, code: string, message: string, fields: FieldError[] = []) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function badRequest(message: string, code = 'bad_request'): HttpError {
  return new HttpError(400, code, message);
}

export function validationFailed(fields: FieldError[]): HttpError {
  return new HttpError(422, 'validation_failed', fields[0]?.message ?? 'Dados inválidos.', fields);
}

export function notFound(message: string): HttpError {
  return new HttpError(404, 'not_found', message);
}

export function conflict(message: string, code = 'conflict'): HttpError {
  return new HttpError(409, code, message);
}

/**
 * Erro que o `express.json()` levanta antes de qualquer rota: corpo malformado
 * ou grande demais. Ele já traz o status certo, e chamar isso de `500` diria ao
 * cliente que o servidor quebrou quando quem mandou o corpo errado foi ele.
 */
function clientBodyError(error: unknown): HttpError | null {
  if (typeof error !== 'object' || error === null) return null;
  const candidate = error as { status?: unknown; statusCode?: unknown; type?: unknown };
  const status = Number(candidate.status ?? candidate.statusCode);
  if (!Number.isInteger(status) || status < 400 || status > 499) return null;

  if (candidate.type === 'entity.too.large') {
    return new HttpError(413, 'body_too_large', 'O corpo do pedido passa do limite aceito.');
  }
  return new HttpError(status, 'malformed_body', 'O corpo do pedido não é um JSON válido.');
}

export function errorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  next: NextFunction
): void {
  if (response.headersSent) {
    next(error);
    return;
  }
  const failure = error instanceof HttpError ? error : clientBodyError(error);
  if (failure) {
    response.status(failure.status).json({
      status: failure.status,
      code: failure.code,
      message: failure.message,
      fields: failure.fields
    });
    return;
  }
  const message = error instanceof Error ? error.message : 'Erro inesperado no servidor.';
  process.stderr.write(`[noteon] erro não tratado: ${message}\n`);
  response.status(500).json({ status: 500, code: 'internal_error', message, fields: [] });
}
