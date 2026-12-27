export interface ScriptInfo {
  script: "syriac" | "coptic" | "geez" | "greek" | "hindi" | "gurmukhi" | "hebrew" | "arabic" | "default";
  isRtl: boolean;
  fontClass: string;
}

/**
 * Detects ancient and liturgical scripts with proper Right-to-Left (RTL) handling
 * and font fallbacks for Syriac, Coptic, Ge'ez, Greek, Devanagari, Hebrew, and Arabic.
 */
export function detectScriptAndFont(text: string, language?: string, editionName?: string): ScriptInfo {
  const t = text || "";
  const lang = (language || "").toLowerCase();
  const ed = (editionName || "").toLowerCase();

  // 1. Syriac: Unicode range \u0700-\u074F
  const hasSyriacChars = /[\u0700-\u074F]/.test(t);
  if (hasSyriacChars || ((lang.includes("syriac") || ed.includes("syriac peshitta")) && !/^[A-Za-z0-9\s.,'":;?!()—–-]+$/.test(t.trim()))) {
    return { script: "syriac", isRtl: true, fontClass: "font-syriac" };
  }

  // 2. Coptic: Unicode range \u2C80-\u2CFF or Coptic letters in Greek block \u03E2-\u03EF
  const hasCopticChars = /[\u2C80-\u2CFF\u03E2-\u03EF]/.test(t);
  if (hasCopticChars || (lang.includes("coptic") && !/^[A-Za-z0-9\s.,'":;?!()—–-]+$/.test(t.trim()))) {
    return { script: "coptic", isRtl: false, fontClass: "font-coptic" };
  }

  // 3. Ge'ez / Ethiopic: Unicode ranges \u1200-\u137F, \u1380-\u139F, \u2D80-\u2DDF
  const hasGeezChars = /[\u1200-\u137F\u1380-\u139F\u2D80-\u2DDF]/.test(t);
  if (hasGeezChars || ((lang.includes("ge'ez") || lang.includes("geez") || lang.includes("ethiopic")) && !/^[A-Za-z0-9\s.,'":;?!()—–-]+$/.test(t.trim()))) {
    return { script: "geez", isRtl: false, fontClass: "font-geez" };
  }

  // 4. Greek: Unicode ranges \u0370-\u03FF, \u1F00-\u1FFF
  const hasGreekChars = /[\u0370-\u03FF\u1F00-\u1FFF]/.test(t);
  if (hasGreekChars || (lang.includes("greek") && !/^[A-Za-z0-9\s.,'":;?!()—–-]+$/.test(t.trim()))) {
    return { script: "greek", isRtl: false, fontClass: "font-greek" };
  }

  // 5. Devanagari / Hindi: Unicode range \u0900-\u097F
  if (/[\u0900-\u097F]/.test(t)) {
    return { script: "hindi", isRtl: false, fontClass: "font-hindi" };
  }

  // 5b. Gurmukhi (Punjabi / Sikh scriptures): Unicode range \u0A00-\u0A7F
  if (/[\u0A00-\u0A7F]/.test(t) || ((lang.includes("gurmukhi") || lang.includes("punjabi")) && !/^[A-Za-z0-9\s.,'":;?!()—–-]+$/.test(t.trim()))) {
    return { script: "gurmukhi", isRtl: false, fontClass: "font-gurmukhi" };
  }

  // 6. Hebrew: Unicode range \u0590-\u05FF
  if (/[\u0590-\u05FF]/.test(t)) {
    return { script: "hebrew", isRtl: true, fontClass: "font-serif" };
  }

  // 7. Arabic: Unicode range \u0600-\u06FF
  if (/[\u0600-\u06FF]/.test(t)) {
    return { script: "arabic", isRtl: true, fontClass: "font-serif" };
  }

  return { script: "default", isRtl: false, fontClass: "font-serif" };
}
