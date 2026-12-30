import { EMPTY_DRAFT } from './sellerDraft';
import type { SellerDraft } from './sellerDraft';

/**
 * O que foi digitado e ainda não entrou na folha, por mês e loja: olhar outra tela e voltar não apaga.
 * Um vendedor que está sendo editado no celular tem o seu próprio rascunho.
 */
const drafts = new Map<string, SellerDraft>();

const key = (month: string, storeId: string, sellerId = 'novo') => `${month}/${storeId}/${sellerId}`;

export const findDraft = (month: string, storeId: string, sellerId?: string): SellerDraft | undefined =>
  drafts.get(key(month, storeId, sellerId));

/** O rascunho do vendedor novo. */
export const getDraft = (month: string, storeId: string): SellerDraft => findDraft(month, storeId) ?? EMPTY_DRAFT;

/** Guarda o rascunho, ou apaga se vier null. */
export function setDraft(month: string, storeId: string, draft: SellerDraft | null, sellerId?: string): void {
  if (draft) drafts.set(key(month, storeId, sellerId), draft);
  else drafts.delete(key(month, storeId, sellerId));
}
