import { VowelItem } from '../types/reading';

// Une seule voyelle (simples et avec accents)
export const VOWELS_SINGLE: VowelItem[] = [
  { id: 'a', display: 'a', category: 'vowel_single', ipa: '[a]', exampleWord: 'ananas', exampleDescriptionFr: 'Comme dans ananas' },
  { id: 'e', display: 'e', category: 'vowel_single', ipa: '[ə]', exampleWord: 'cheval', exampleDescriptionFr: 'Comme dans cheval' },
  { id: 'i', display: 'i', category: 'vowel_single', ipa: '[i]', exampleWord: 'igloo', exampleDescriptionFr: 'Comme dans igloo' },
  { id: 'o', display: 'o', category: 'vowel_single', ipa: '[o]', exampleWord: 'orange', exampleDescriptionFr: 'Comme dans orange' },
  { id: 'u', display: 'u', category: 'vowel_single', ipa: '[y]', exampleWord: 'usine', exampleDescriptionFr: 'Comme dans usine' },
  { id: 'y', display: 'y', category: 'vowel_single', ipa: '[i]', exampleWord: 'stylo', exampleDescriptionFr: 'Son [i] comme dans stylo (jamais igrec)' },
  { id: 'é', display: 'é', category: 'vowel_single', ipa: '[e]', exampleWord: 'école', exampleDescriptionFr: 'Son [e] fermé' },
  { id: 'è', display: 'è', category: 'vowel_single', ipa: '[ɛ]', exampleWord: 'chèvre', exampleDescriptionFr: 'Son [ɛ] ouvert' },
  { id: 'ê', display: 'ê', category: 'vowel_single', ipa: '[ɛ]', exampleWord: 'fête', exampleDescriptionFr: 'Son [ɛ] ouvert comme dans fête' },
];

export const VOWELS_1 = VOWELS_SINGLE;

// Plus d'une voyelle : SONS ORAUX DOUX UNIQUEMENT (Sons nasaux difficiles supprimés !)
export const VOWELS_MULTI: VowelItem[] = [
  { id: 'ou', display: 'ou', category: 'vowel_multi', ipa: '[u]', exampleWord: 'loup', exampleDescriptionFr: 'Son [u] comme dans loup' },
  { id: 'oi', display: 'oi', category: 'vowel_multi', ipa: '[wa]', exampleWord: 'oiseau', exampleDescriptionFr: 'Son [wa] comme dans oiseau' },
  { id: 'ai', display: 'ai', category: 'vowel_multi', ipa: '[ɛ]', exampleWord: 'lait', exampleDescriptionFr: 'Son [ɛ] comme dans lait' },
  { id: 'eu', display: 'eu', category: 'vowel_multi', ipa: '[ø]', exampleWord: 'bleu', exampleDescriptionFr: 'Son [ø] comme dans bleu' },
  { id: 'au', display: 'au', category: 'vowel_multi', ipa: '[o]', exampleWord: 'auto', exampleDescriptionFr: 'Son [o] comme dans auto' },
  { id: 'eau', display: 'eau', category: 'vowel_multi', ipa: '[o]', exampleWord: 'bateau', exampleDescriptionFr: 'Son [o] comme dans bateau' },
  { id: 'ui', display: 'ui', category: 'vowel_multi', ipa: '[ɥi]', exampleWord: 'pluie', exampleDescriptionFr: 'Son [ɥi] comme dans pluie' },
  { id: 'oui', display: 'oui', category: 'vowel_multi', ipa: '[wi]', exampleWord: 'ouistiti', exampleDescriptionFr: 'Son [wi] comme dans ouistiti' },
  { id: 'ieu', display: 'ieu', category: 'vowel_multi', ipa: '[jø]', exampleWord: 'mieux', exampleDescriptionFr: 'Son [jø] comme dans mieux, dieu, lieu' },
];

export const VOWELS_2 = VOWELS_MULTI;
export const VOWELS_3 = VOWELS_MULTI;

