import { HttpErrorResponse } from '@angular/common/http';
import type { ApiError, ApiErrorBody } from '@core/models';

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ApiErrorBody).code === 'string' &&
    typeof (value as ApiErrorBody).message === 'string'
  );
}

const FALLBACK_MESSAGES: Record<number, string> = {
  400: 'Dados inválidos.',
  401: 'Sessão expirada. Entre novamente.',
  403: 'Você não tem permissão para esta ação.',
  404: 'Registro não encontrado.',
  409: 'Conflito com o estado atual do registro.',
  422: 'Dados inválidos.',
};

/** Normaliza qualquer erro HTTP no formato ApiError usado pelo front. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Sem conexão com o servidor. Verifique sua internet e tente novamente.',
      };
    }
    if (isApiErrorBody(error.error)) {
      return { status: error.status, ...error.error };
    }
    return {
      status: error.status,
      code: `HTTP_${error.status}`,
      message:
        FALLBACK_MESSAGES[error.status] ??
        (error.status >= 500
          ? 'Erro no servidor. Tente novamente em instantes.'
          : 'Erro inesperado.'),
    };
  }
  if (isApiError(error)) return error;
  return { status: -1, code: 'UNKNOWN', message: 'Erro inesperado.' };
}

export function isApiError(value: unknown): value is ApiError {
  return isApiErrorBody(value) && typeof (value as ApiError).status === 'number';
}

/** Mensagem pronta para exibir ao usuário. */
export function errorMessage(error: unknown): string {
  return toApiError(error).message;
}
