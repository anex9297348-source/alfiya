import { createContext, useContext } from 'react';
import type { LanguageCode } from '../lib/types';
import { en, type TranslationSchema } from './en';
import { ml } from './ml';

export const dictionaries: Record<LanguageCode, TranslationSchema> = {
  en,
  ml,
};

export interface I18nContextValue {
  lang: LanguageCode;
  t: TranslationSchema;
}

export const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  t: en,
});

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
