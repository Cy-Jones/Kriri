"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
} from "react";

const NO_MESSAGES = {};
const LocaleContext = createContext({ messages: NO_MESSAGES });

export function formatNumber(value, locale) {
  return locale ? new Intl.NumberFormat(locale).format(value) : String(value);
}

export function LocaleProvider({ locale, messages = NO_MESSAGES, children }) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  return { locale: useContext(LocaleContext).locale };
}

/**
 * Resolve component strings in precedence order: explicit `labels` prop,
 * active `LocaleProvider` messages for `namespace`, then English `defaults`.
 */
export function useMessages(namespace, defaults, labels) {
  const { locale, messages } = useContext(LocaleContext);
  const provided = messages[namespace];
  const labelsKey = labels ? JSON.stringify(labels) : "";
  const stableLabels = useMemo(
    () => (labelsKey ? JSON.parse(labelsKey) : undefined),
    [labelsKey],
  );

  return useCallback(
    (key, values) => {
      const template = stableLabels?.[key] ?? provided?.[key] ?? defaults[key];
      if (!values) return template;
      return template.replace(/\{(\w+)\}/g, (match, name) => {
        const value = values[name];
        if (value === undefined) return match;
        return typeof value === "number" ? formatNumber(value, locale) : value;
      });
    },
    [defaults, stableLabels, locale, provided],
  );
}
