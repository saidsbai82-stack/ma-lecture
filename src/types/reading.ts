export type LetterLevel = 'facile' | 'moyen' | 'avance';

export type VowelCategory = 'vowel_single' | 'vowel_multi';

export type ScriptMode = 'minuscule' | 'majuscule' | 'cursive';

export interface VowelItem {
  id: string;
  display: string;
  category: VowelCategory;
  ipa?: string;
  exampleWord: string;
  exampleDescriptionFr?: string;
  audioPronunciation?: string;
}

export interface IllustratedWord {
  article: 'un' | 'une';
  word: string;
  syllables: string[];
  emoji: string;
  meaningFr: string;
  targetSyllableIndex: number;
}

export interface TargetLetter {
  id: string; // 'm', 'b', 'ch', 'br', 'bl', etc.
  nameFr: string; // "La lettre M", "La combinaison BL", etc.
  soundIpa: string; // "[m]", "[bl]"
  difficultyRank: number;
  level: LetterLevel;
  levelLabelFr: string;
  frenchPhonicsTip: string;
  mouthGestureEmoji: string;
  color: string;
  accentBg: string;
  rulesNote?: string;
  words: IllustratedWord[];
}
