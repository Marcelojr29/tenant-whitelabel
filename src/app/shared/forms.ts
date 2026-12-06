import type { FieldTree } from '@angular/forms/signals';

/** Primeira mensagem de erro de um campo, exibida só depois que o usuário interagiu (touched). */
export function fieldError<T>(field: FieldTree<T>): string | null {
  const state = field();
  return state.touched() ? (state.errors()[0]?.message ?? null) : null;
}
