/**
 * Construit la syllabe résultant de la fusion entre la consonne cible et la voyelle
 */
export function buildSyllable(consonantId: string, vowelId: string): {
  syllable: string;
  consonantPart: string;
  vowelPart: string;
  phoneticHint?: string;
  isSpecialRule?: boolean;
} {
  const c = consonantId.toLowerCase();
  const v = vowelId.toLowerCase();

  // Cas particulier pour 'ch' (Son [ʃ] unique fondu)
  if (c === 'ch') {
    return {
      syllable: `ch${v}`,
      consonantPart: 'ch',
      vowelPart: v,
      phoneticHint: `Son [ʃ] unique (comme dans chat)`,
      isSpecialRule: true,
    };
  }

  // Cas particulier pour 'ph' (Son [f] unique fondu)
  if (c === 'ph') {
    return {
      syllable: `ph${v}`,
      consonantPart: 'ph',
      vowelPart: v,
      phoneticHint: `Son [f] unique (comme dans phare)`,
      isSpecialRule: true,
    };
  }

  // Cas particulier pour 'gu' (Son [g] dur uniquement devant e, i, y)
  if (c === 'gu') {
    return {
      syllable: `gu${v}`,
      consonantPart: 'gu',
      vowelPart: v,
      phoneticHint: `Son dur [g] (le U est muet devant e, i, y)`,
      isSpecialRule: true,
    };
  }

  // Cas particulier pour 'qu' (Son [k] unique, le U accompagne toujours le Q)
  if (c === 'qu') {
    return {
      syllable: `qu${v}`,
      consonantPart: 'qu',
      vowelPart: v,
      phoneticHint: `Son [k] unique (le U accompagne toujours le Q)`,
      isSpecialRule: true,
    };
  }

  // Cas particulier pour 'c'
  if (c === 'c') {
    const isSoft = ['e', 'i', 'y', 'é', 'è', 'ê'].includes(v);
    return {
      syllable: `c${v}`,
      consonantPart: 'c',
      vowelPart: v,
      phoneticHint: isSoft ? `C doux = [s] (comme dans citron/cerise)` : `C dur = [k] (comme dans canard/café)`,
      isSpecialRule: true,
    };
  }

  // Cas particulier pour 'g'
  if (c === 'g') {
    const isSoft = ['e', 'i', 'y', 'é', 'è', 'ê'].includes(v);
    return {
      syllable: `g${v}`,
      consonantPart: 'g',
      vowelPart: v,
      phoneticHint: isSoft ? `G doux = [ʒ] (comme dans girafe/genou)` : `G dur = [g] (comme dans gâteau/gare)`,
      isSpecialRule: true,
    };
  }

  // Cas régulier (lettres simples ou combinaisons comme vr, bl, cl, fl, gl, pl)
  return {
    syllable: `${c}${v}`,
    consonantPart: c,
    vowelPart: v,
    phoneticHint: undefined,
    isSpecialRule: false,
  };
}

/**
 * Formate le texte selon la police sélectionnée (minuscule, majuscule ou cursive)
 */
export function formatScriptText(text: string, mode: 'minuscule' | 'majuscule' | 'cursive'): string {
  if (mode === 'majuscule') {
    return text.toUpperCase();
  }
  return text.toLowerCase();
}
