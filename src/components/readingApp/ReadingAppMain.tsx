import React, { useState, useEffect, useRef } from 'react';
import { TargetLetter, ScriptMode, VowelItem, IllustratedWord } from '../../types/reading';
import { TARGET_LETTERS } from '../../data/frenchLetters';
import { VOWELS_SINGLE, VOWELS_MULTI } from '../../data/vowels';
import { buildSyllable, formatScriptText } from '../../utils/syllableRules';
import { speechService, soundEffects } from '../../services/speech';
import { 
  X, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  Minimize2, 
  Moon, 
  Sun, 
  HelpCircle, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  RotateCcw, 
  Play, 
  Pause, 
  Plus, 
  Minus,
  Scissors
} from 'lucide-react';
import confetti from 'canvas-confetti';

export type SkillTab = 'vowel_single' | 'vowel_multi' | 'words';

interface CardItem {
  id: string;
  type: SkillTab;
  article?: 'un' | 'une';
  mainText: string;
  consonantPart?: string;
  vowelPart?: string;
  vowelIpa?: string;
  emoji?: string;
  syllables?: string[];
  targetSyllableIndex?: number;
  audioText: string;
  pronunciationVariant?: 's' | 't';
  pronunciationNote?: string;
  pronunciationExample?: string;
}

// 3 Compétences ciblées avec couleurs contrastées
const SKILL_THEMES: Record<SkillTab, { 
  name: string; 
  shortLabel: string;
  drawerLabel: string;
  btnActiveClass: string;
  badgeClass: string; 
}> = {
  vowel_single: {
    name: 'Une seule voyelle',
    shortLabel: '1 Voyelle',
    drawerLabel: '1. Une seule voyelle (a, e, i, o, u, y, é, è, ê)',
    btnActiveClass: 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 border-emerald-400',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-700',
  },
  vowel_multi: {
    name: "Plus d'une voyelle",
    shortLabel: '+1 Voyelle',
    drawerLabel: "2. Plus d'une voyelle (ou, oi, ai, eu, au, eau, ui, oui, ieu)",
    btnActiveClass: 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 border-indigo-400',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-700',
  },
  words: {
    name: 'Mots',
    shortLabel: 'Mots',
    drawerLabel: '3. Mots (avec un / une)',
    btnActiveClass: 'bg-rose-600 text-white shadow-md shadow-rose-600/30 border-rose-400',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-700',
  },
};

// Liste stricte des syllabes exclues demandées par l'utilisateur
const EXCLUDED_SYLLABLES = new Set([
  'dê',
  'dai',
  'teu',
  'tè',
  'jé',
  'jè',
  'jei',
  'jie',
  'jieu',
  'cê',
  'crei',
  'drei',
  'drie',
  'drieu',
  'frie',
  'frieu',
  'greau',
  'vru',
  'vrei',
  'vrui',
  'vra',
  'blau',
  'blei',
  'floi',
  'flie',
  'flieu',
  'glei',
  'cly',
  'cleu',
  'cleau',
  'clui',
  'cloui',
  'clieu',
]);

export const InteractiveReadingDesign: React.FC = () => {
  // Navigation & Letter state
  const [currentLetter, setCurrentLetter] = useState<TargetLetter>(TARGET_LETTERS[0]);
  const [currentSkill, setCurrentSkill] = useState<SkillTab>('vowel_single');
  const [cardIndex, setCardIndex] = useState<number>(0);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  // App settings & theme
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [scriptMode, setScriptMode] = useState<ScriptMode>('minuscule');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  // Feature: Show or hide word syllables breakdown (activable près de l'icône écouter)
  const [showSyllables, setShowSyllables] = useState<boolean>(true);

  // Auto-play timer
  const [isAutoPlay, setIsAutoPlay] = useState<boolean>(false);
  const [duration, setDuration] = useState<number>(5.0); // 5.0 seconds
  const [timeLeft, setTimeLeft] = useState<number>(5.0);

  // Student progress & stumbling tracking
  const [knownCardIds, setKnownCardIds] = useState<string[]>([]);
  interface StumbledItem {
    id: string;
    label: string;
    audioText: string;
  }
  const [stumbledItems, setStumbledItems] = useState<StumbledItem[]>([]);
  const [totalStars, setTotalStars] = useState<number>(1);
  const [showBadgesModal, setShowBadgesModal] = useState<boolean>(false);
  const [showStumbleModal, setShowStumbleModal] = useState<boolean>(false);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Définition stricte des Sons Uniques (ch, ph, qu, gu) et de leurs voyelles spécifiques
  const UNIQUE_SOUNDS = ['ch', 'ph', 'qu', 'gu'] as const;
  type UniqueSound = typeof UNIQUE_SOUNDS[number];

  const isUniqueSound = (id: string): id is UniqueSound => {
    return UNIQUE_SOUNDS.includes(id.toLowerCase() as UniqueSound);
  };

  const UNIQUE_SOUND_VOWELS: Record<UniqueSound, string[]> = {
    ch: ['a', 'o', 'u', 'i', 'e', 'é', 'oi', 'ieu'],
    ph: ['a', 'o', 'y', 'e', 'é'],
    qu: ['a', 'e', 'i', 'o', 'oi'],
    gu: ['e', 'i', 'y'],
  };

  // Generate cards for the active target letter and skill
  const getCardsForCurrentState = (): CardItem[] => {
    // RÈGLE STRICTE POUR LES SONS UNIQUES (ch, ph, qu, gu) :
    // Ne s'affichent JAMAIS avec toutes les voyelles, UNIQUEMENT avec leurs voyelles spécifiques !
    if (isUniqueSound(currentLetter.id)) {
      if (currentSkill === 'words') {
        return currentLetter.words.map((w: IllustratedWord, idx: number) => ({
          id: `${currentLetter.id}_word_${idx}`,
          type: 'words',
          article: w.article,
          mainText: w.word,
          emoji: w.emoji,
          syllables: w.syllables,
          targetSyllableIndex: w.targetSyllableIndex,
          audioText: `${w.article} ${w.word}`,
        }));
      }

      // Pour les compétences de voyelles : TOUJOURS ET UNIQUEMENT les voyelles spécifiques !
      const allowedVowelIds = UNIQUE_SOUND_VOWELS[currentLetter.id.toLowerCase() as UniqueSound];
      const allVowels = [...VOWELS_SINGLE, ...VOWELS_MULTI];
      const specificVowels = allowedVowelIds
        .map((vid) => allVowels.find((v) => v.id === vid))
        .filter((v): v is VowelItem => !!v);

      const items: CardItem[] = [];
      for (const v of specificVowels) {
        const { syllable, consonantPart, vowelPart } = buildSyllable(currentLetter.id, v.id);
        if (EXCLUDED_SYLLABLES.has(syllable.toLowerCase())) continue;
        items.push({
          id: `${currentLetter.id}_single_${v.id}`,
          type: 'vowel_single',
          mainText: syllable,
          consonantPart,
          vowelPart,
          vowelIpa: v.ipa,
          audioText: syllable,
        });
      }

      // Ajout spécifique demandé pour PH : 'phra' (comme dans phrase)
      if (currentLetter.id === 'ph') {
        items.push({
          id: 'ph_single_phra',
          type: 'vowel_single',
          mainText: 'phra',
          consonantPart: 'phr',
          vowelPart: 'a',
          vowelIpa: '[fʁa]',
          audioText: 'phrase',
        });
      }

      return items;
    }

    // Cas spécifique pour la lettre K : conserver UNIQUEMENT ka, ki, koa
    if (currentLetter.id === 'k') {
      if (currentSkill === 'vowel_single') {
        const kVowels = VOWELS_SINGLE.filter((v) => ['a', 'i'].includes(v.id));
        return kVowels.map((v) => {
          const { syllable, consonantPart, vowelPart } = buildSyllable('k', v.id);
          return {
            id: `k_single_${v.id}`,
            type: 'vowel_single',
            mainText: syllable,
            consonantPart,
            vowelPart,
            vowelIpa: v.ipa,
            audioText: syllable,
          };
        });
      }
      if (currentSkill === 'vowel_multi') {
        const { syllable, consonantPart, vowelPart } = buildSyllable('k', 'oa');
        return [{
          id: 'k_multi_oa',
          type: 'vowel_multi',
          mainText: syllable,
          consonantPart,
          vowelPart,
          vowelIpa: '[wa]',
          audioText: syllable,
        }];
      }
      return currentLetter.words.map((w: IllustratedWord, idx: number) => ({
        id: `k_word_${idx}`,
        type: 'words',
        article: w.article,
        mainText: w.word,
        emoji: w.emoji,
        syllables: w.syllables,
        targetSyllableIndex: w.targetSyllableIndex,
        audioText: `${w.article} ${w.word}`,
      }));
    }

    // Cas spécifique pour la lettre W : conserver UNIQUEMENT wa, wi
    if (currentLetter.id === 'w') {
      if (currentSkill === 'vowel_single') {
        const wVowels = VOWELS_SINGLE.filter((v) => ['a', 'i'].includes(v.id));
        return wVowels.map((v) => {
          const { syllable, consonantPart, vowelPart } = buildSyllable('w', v.id);
          return {
            id: `w_single_${v.id}`,
            type: 'vowel_single',
            mainText: syllable,
            consonantPart,
            vowelPart,
            vowelIpa: v.ipa,
            audioText: syllable,
          };
        });
      }
      if (currentSkill === 'vowel_multi') {
        return [];
      }
      return currentLetter.words.map((w: IllustratedWord, idx: number) => ({
        id: `w_word_${idx}`,
        type: 'words',
        article: w.article,
        mainText: w.word,
        emoji: w.emoji,
        syllables: w.syllables,
        targetSyllableIndex: w.targetSyllableIndex,
        audioText: `${w.article} ${w.word}`,
      }));
    }

    // Cas standard (lettres simples et combinaisons avec R et L)
    if (currentSkill === 'vowel_single') {
      const items: CardItem[] = [];
      for (const v of VOWELS_SINGLE) {
        const { syllable, consonantPart, vowelPart } = buildSyllable(currentLetter.id, v.id);
        if (EXCLUDED_SYLLABLES.has(syllable.toLowerCase())) continue;
        items.push({
          id: `${currentLetter.id}_single_${v.id}`,
          type: 'vowel_single',
          mainText: syllable,
          consonantPart,
          vowelPart,
          vowelIpa: v.ipa,
          audioText: syllable,
        });
      }

      // Ajout spécifique pour la lettre C : ça et ço (avec cédille, son [s])
      if (currentLetter.id === 'c') {
        items.push({
          id: 'c_single_cedille_a',
          type: 'vowel_single',
          mainText: 'ça',
          consonantPart: 'ç',
          vowelPart: 'a',
          vowelIpa: '[sa]',
          audioText: 'sa',
        });
        items.push({
          id: 'c_single_cedille_o',
          type: 'vowel_single',
          mainText: 'ço',
          consonantPart: 'ç',
          vowelPart: 'o',
          vowelIpa: '[so]',
          audioText: 'seau',
        });
      }

      return items;
    }

    if (currentSkill === 'vowel_multi') {
      const items: CardItem[] = [];
      for (const v of VOWELS_MULTI) {
        const { syllable, consonantPart, vowelPart } = buildSyllable(currentLetter.id, v.id);
        if (EXCLUDED_SYLLABLES.has(syllable.toLowerCase())) continue;

        // Cas tieu : conserver uniquement la lecture en [sjø] comme cieu (ambitieux)
        if (currentLetter.id === 't' && v.id === 'ieu') {
          items.push({
            id: 't_multi_ieu',
            type: 'vowel_multi',
            mainText: 'tieu',
            consonantPart: 't',
            vowelPart: 'ieu',
            vowelIpa: '[sjø]',
            audioText: 'sieux',
          });
          continue;
        }

        items.push({
          id: `${currentLetter.id}_multi_${v.id}`,
          type: 'vowel_multi',
          mainText: syllable,
          consonantPart,
          vowelPart,
          vowelIpa: v.ipa,
          audioText: syllable,
        });
      }

      // Ajout spécifique pour CR : 'créa' (comme dans création)
      if (currentLetter.id === 'cr') {
        items.push({
          id: 'cr_multi_ea',
          type: 'vowel_multi',
          mainText: 'créa',
          consonantPart: 'cr',
          vowelPart: 'éa',
          vowelIpa: '[kʁe.a]',
          audioText: 'créa',
        });
      }

      // Ajout spécifique pour CL : 'clio' et 'clia'
      if (currentLetter.id === 'cl') {
        items.push({
          id: 'cl_multi_io',
          type: 'vowel_multi',
          mainText: 'clio',
          consonantPart: 'cl',
          vowelPart: 'io',
          vowelIpa: '[kljo]',
          audioText: 'clio',
        });
        items.push({
          id: 'cl_multi_ia',
          type: 'vowel_multi',
          mainText: 'clia',
          consonantPart: 'cl',
          vowelPart: 'ia',
          vowelIpa: '[klja]',
          audioText: 'clia',
        });
      }

      return items;
    }

    // Words skill
    return currentLetter.words.map((w: IllustratedWord, idx: number) => ({
      id: `${currentLetter.id}_word_${idx}`,
      type: 'words',
      article: w.article,
      mainText: w.word,
      emoji: w.emoji,
      syllables: w.syllables,
      targetSyllableIndex: w.targetSyllableIndex,
      audioText: `${w.article} ${w.word}`,
    }));
  };

  const cards = getCardsForCurrentState();
  const currentCard = cards[cardIndex % cards.length] || cards[0];
  const progressPercent = Math.round(((cardIndex + 1) / Math.max(cards.length, 1)) * 100);

  // Play audio ONLY when triggered manually by user click
  const speakCurrentCard = (rate: number = 0.85) => {
    if (isMuted || !currentCard) return;
    soundEffects.playPop();
    speechService.speak(currentCard.audioText, rate);
  };

  const speakSpecificSyllable = (syllableText: string) => {
    if (isMuted) return;
    soundEffects.playPop();
    speechService.speakSyllable(syllableText, 0.85);
  };

  // Reset timer on card change (NO auto-speech, child must click to listen)
  useEffect(() => {
    setTimeLeft(duration);
  }, [cardIndex, currentSkill, currentLetter.id]);

  // Passage automatique entre compétences
  const handleNextCard = () => {
    soundEffects.playPop();
    if (cardIndex + 1 < cards.length) {
      setCardIndex(cardIndex + 1);
    } else {
      // Transition automatique :
      // Pour les sons uniques (ch, ph, qu, gu) et W, enchaînement direct Voyelles spécifiques -> Mots !
      if (isUniqueSound(currentLetter.id) || currentLetter.id === 'w') {
        if (currentSkill !== 'words') {
          setCurrentSkill('words');
          setCardIndex(0);
        } else {
          // Fin des mots : passer à la lettre suivante
          const currentLetterIdx = TARGET_LETTERS.findIndex((l) => l.id === currentLetter.id);
          const nextLetter = TARGET_LETTERS[(currentLetterIdx + 1) % TARGET_LETTERS.length];
          setCurrentLetter(nextLetter);
          setCurrentSkill('vowel_single');
          setCardIndex(0);
        }
      } else {
        if (currentSkill === 'vowel_single') {
          setCurrentSkill('vowel_multi');
          setCardIndex(0);
        } else if (currentSkill === 'vowel_multi') {
          setCurrentSkill('words');
          setCardIndex(0);
        } else {
          // Fin des mots : passer à la lettre suivante
          const currentLetterIdx = TARGET_LETTERS.findIndex((l) => l.id === currentLetter.id);
          const nextLetter = TARGET_LETTERS[(currentLetterIdx + 1) % TARGET_LETTERS.length];
          setCurrentLetter(nextLetter);
          setCurrentSkill('vowel_single');
          setCardIndex(0);
        }
      }
    }
  };

  const handlePrevCard = () => {
    soundEffects.playPop();
    if (cardIndex > 0) {
      setCardIndex(cardIndex - 1);
    } else {
      // Transition automatique vers la compétence précédente
      if (isUniqueSound(currentLetter.id) || currentLetter.id === 'w') {
        if (currentSkill === 'words') {
          setCurrentSkill('vowel_single');
          const count = currentLetter.id === 'w' ? 2 : UNIQUE_SOUND_VOWELS[currentLetter.id.toLowerCase() as UniqueSound].length;
          setCardIndex(Math.max(0, count - 1));
        } else {
          // Lettre précédente
          const currentLetterIdx = TARGET_LETTERS.findIndex((l) => l.id === currentLetter.id);
          const prevLetter = TARGET_LETTERS[(currentLetterIdx - 1 + TARGET_LETTERS.length) % TARGET_LETTERS.length];
          setCurrentLetter(prevLetter);
          setCurrentSkill('words');
          setCardIndex(Math.max(0, prevLetter.words.length - 1));
        }
      } else {
        if (currentSkill === 'words') {
          setCurrentSkill('vowel_multi');
          const prevCards = currentLetter.id === 'k' ? 1 : VOWELS_MULTI.length;
          setCardIndex(prevCards - 1);
        } else if (currentSkill === 'vowel_multi') {
          setCurrentSkill('vowel_single');
          const prevCards = currentLetter.id === 'k' ? 2 : VOWELS_SINGLE.length;
          setCardIndex(prevCards - 1);
        } else {
          // Lettre précédente
          const currentLetterIdx = TARGET_LETTERS.findIndex((l) => l.id === currentLetter.id);
          const prevLetter = TARGET_LETTERS[(currentLetterIdx - 1 + TARGET_LETTERS.length) % TARGET_LETTERS.length];
          setCurrentLetter(prevLetter);
          setCurrentSkill('words');
          setCardIndex(Math.max(0, prevLetter.words.length - 1));
        }
      }
    }
  };

  // Auto-play timer effect (avance automatiquement à travers toutes les compétences !)
  useEffect(() => {
    if (!isAutoPlay) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.2) {
          handleNextCard();
          return duration;
        }
        return parseFloat((prev - 0.1).toFixed(1));
      });
    }, 100);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isAutoPlay, cardIndex, duration, currentSkill, currentLetter.id, cards.length]);

  const handleKnown = () => {
    soundEffects.playSuccess();
    if (currentCard && !knownCardIds.includes(currentCard.id)) {
      setKnownCardIds((prev) => [...prev, currentCard.id]);
      setTotalStars((s) => s + 1);
    }
    if (currentCard) {
      setStumbledItems((prev) => prev.filter((item) => item.id !== currentCard.id));
    }
    handleNextCard();
  };

  const handleStumble = () => {
    soundEffects.playOops();
    if (currentCard && !stumbledItems.some((item) => item.id === currentCard.id)) {
      const cardLabel = currentCard.type === 'words'
        ? `${currentCard.article ? currentCard.article + ' ' : ''}${currentCard.mainText}`.trim()
        : currentCard.pronunciationVariant
        ? `${currentCard.mainText} [${currentCard.pronunciationVariant}] (${currentCard.pronunciationExample})`
        : currentCard.mainText;

      setStumbledItems((prev) => [
        ...prev,
        {
          id: currentCard.id,
          label: cardLabel,
          audioText: currentCard.audioText,
        },
      ]);
    }
    handleNextCard();
  };

  const handleResetTimer = () => {
    soundEffects.playPop();
    setTimeLeft(duration);
  };

  const toggleScriptMode = () => {
    soundEffects.playPop();
    if (scriptMode === 'minuscule') setScriptMode('majuscule');
    else if (scriptMode === 'majuscule') setScriptMode('cursive');
    else setScriptMode('minuscule');
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const getCardFontSize = () => {
    if (currentSkill === 'words') return 'text-4xl sm:text-5xl md:text-6xl font-bold';
    return 'text-7xl sm:text-8xl md:text-9xl font-extrabold';
  };

  // Helper to highlight target letter in continuous word
  const renderHighlightedContinuousWord = (word: string, target: string) => {
    const lowerWord = word.toLowerCase();
    const lowerTarget = target.toLowerCase();
    const idx = lowerWord.indexOf(lowerTarget);
    if (idx === -1) {
      return <span>{formatScriptText(word, scriptMode)}</span>;
    }
    const before = word.slice(0, idx);
    const match = word.slice(idx, idx + target.length);
    const after = word.slice(idx + target.length);

    return (
      <span>
        {before && <span className="text-[#E11D48] dark:text-[#FB7185]">{formatScriptText(before, scriptMode)}</span>}
        <span className="text-[#2563EB] dark:text-[#60A5FA] font-black underline decoration-blue-400 decoration-4 underline-offset-4">
          {formatScriptText(match, scriptMode)}
        </span>
        {after && <span className="text-[#E11D48] dark:text-[#FB7185]">{formatScriptText(after, scriptMode)}</span>}
      </span>
    );
  };

  return (
    <div
      className={`min-h-screen relative flex flex-col justify-between font-fredoka transition-colors duration-300 select-none overflow-x-hidden ${
        isDarkTheme ? 'bg-slate-950 text-slate-100' : 'bg-[#FFFBEB] text-slate-800'
      }`}
      dir="ltr"
    >
      {/* Background illustration: Images provided by user (portrait on mobile, landscape on desktop) */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        {/* Mobile / Portrait ratio: IMG_20261109_125502_c7225b76.png */}
        <img
          src="/assets/aistudio/IMG_20261109_125502_c7225b76.png"
          alt="Classe interactive portrait"
          className="block sm:hidden w-full h-full object-cover object-center"
        />
        {/* Tablet & Desktop / Landscape ratio: Apprendre_en_s_amusant_en_classe_e5730abf.png */}
        <img
          src="/assets/aistudio/Apprendre_en_s_amusant_en_classe_e5730abf.png"
          alt="Classe interactive paysage"
          className="hidden sm:block w-full h-full object-cover object-center"
        />
        {/* Soft translucent luminous veil to guarantee crisp readability and contrast */}
        <div
          className={`absolute inset-0 transition-colors duration-300 ${
            isDarkTheme
              ? 'bg-slate-950/80 backdrop-blur-[2px]'
              : 'bg-amber-50/25 backdrop-blur-[1px]'
          }`}
        />
      </div>

      {/* ======================= TOP BAR (HEADER) ======================= */}
      <header className="relative z-30 max-w-md md:max-w-xl mx-auto w-full px-4 pt-3 pb-2 flex items-center justify-between gap-1.5">
        {/* Help button */}
        <button
          onClick={() => {
            soundEffects.playPop();
            setShowHelpModal(true);
          }}
          className={`w-11 h-11 md:w-12 md:h-12 rounded-2xl flex items-center justify-center transition-all shadow-xs cursor-pointer ${
            isDarkTheme
              ? 'bg-slate-900 border-2 border-amber-600 text-amber-400'
              : 'bg-white border-2 border-amber-300 text-amber-700 hover:bg-amber-50'
          }`}
          title="Guide & Méthode syllabique"
        >
          <HelpCircle className="w-5 h-5 md:w-6 md:h-6" />
        </button>

        {/* Sound toggle button */}
        <button
          onClick={() => {
            setIsMuted(!isMuted);
            soundEffects.playPop();
          }}
          className={`w-11 h-11 md:w-12 md:h-12 rounded-2xl flex items-center justify-center transition-all shadow-xs cursor-pointer ${
            isDarkTheme
              ? 'bg-slate-900 border-2 border-emerald-600 text-emerald-400'
              : 'bg-white border-2 border-emerald-400 text-emerald-600 hover:bg-emerald-50'
          }`}
          title="Activer / Couper le son"
        >
          {isMuted ? (
            <VolumeX className="w-5 h-5 md:w-6 md:h-6 text-rose-500" />
          ) : (
            <Volume2 className="w-5 h-5 md:w-6 md:h-6" />
          )}
        </button>

        {/* Fullscreen button */}
        <button
          onClick={toggleFullscreen}
          className={`w-11 h-11 md:w-12 md:h-12 rounded-2xl flex items-center justify-center transition-all shadow-xs cursor-pointer ${
            isDarkTheme
              ? 'bg-slate-900 border-2 border-sky-600 text-sky-400'
              : 'bg-white border-2 border-sky-300 text-sky-600 hover:bg-sky-50'
          }`}
          title="Plein écran"
        >
          {isFullscreen ? (
            <Minimize2 className="w-5 h-5 md:w-6 md:h-6" />
          ) : (
            <Maximize2 className="w-5 h-5 md:w-6 md:h-6" />
          )}
        </button>

        {/* Theme mode button */}
        <button
          onClick={() => {
            setIsDarkTheme(!isDarkTheme);
            soundEffects.playPop();
          }}
          className={`w-11 h-11 md:w-12 md:h-12 rounded-2xl flex items-center justify-center transition-all shadow-xs cursor-pointer ${
            isDarkTheme
              ? 'bg-slate-900 border-2 border-indigo-600 text-indigo-400'
              : 'bg-white border-2 border-indigo-300 text-indigo-600 hover:bg-indigo-50'
          }`}
          title="Mode clair / sombre"
        >
          {isDarkTheme ? (
            <Sun className="w-5 h-5 md:w-6 md:h-6 text-amber-400" />
          ) : (
            <Moon className="w-5 h-5 md:w-6 md:h-6" />
          )}
        </button>

        {/* Font / Script toggle button (T) */}
        <button
          onClick={toggleScriptMode}
          className={`w-11 h-11 md:w-12 md:h-12 rounded-2xl flex items-center justify-center font-bold text-lg md:text-xl transition-all shadow-xs cursor-pointer ${
            isDarkTheme
              ? 'bg-slate-900 border-2 border-amber-600 text-amber-400'
              : 'bg-white border-2 border-amber-400 text-amber-800 hover:bg-amber-50'
          }`}
          title={`Police : ${scriptMode === 'cursive' ? 'cursive' : scriptMode === 'majuscule' ? 'majuscule' : 'minuscule'}`}
        >
          {scriptMode === 'cursive' ? '𝒶' : scriptMode === 'majuscule' ? 'T' : 't'}
        </button>

        {/* Avatar button */}
        <div
          onClick={() => {
            soundEffects.playPop();
            setShowBadgesModal(true);
          }}
          className="w-11 h-11 md:w-12 md:h-12 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center text-2xl shadow-xs cursor-pointer hover:scale-105 active:scale-95 transition-transform"
          title="Mon Profil & Récompenses"
        >
          👦
        </div>

        {/* Target Letter Contrasting Yellow Button (Top-Right) */}
        <button
          onClick={() => {
            soundEffects.playPop();
            setIsDrawerOpen(true);
          }}
          className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-[#F59E0B] hover:bg-[#D97706] text-white flex items-center justify-center text-2xl md:text-3xl font-extrabold shadow-md shadow-amber-500/30 border-2 border-amber-200 cursor-pointer transform hover:scale-105 active:scale-95 transition-all ring-2 ring-amber-300"
          title="Changer la lettre cible ou la compétence"
        >
          <span className={scriptMode === 'cursive' ? 'font-cursive text-3xl' : 'font-fredoka'}>
            {formatScriptText(currentLetter.id, scriptMode)}
          </span>
        </button>
      </header>

      {/* ======================= PROGRESS TRACKER WITH CONTRASTING HIGHLIGHTS ======================= */}
      <div className="relative z-20 max-w-md md:max-w-xl mx-auto w-full px-4 mb-2">
        <div className="flex items-center justify-between text-xs md:text-sm font-bold text-slate-600 dark:text-slate-300 mb-1.5 flex-wrap gap-1">
          {/* Progress percentage */}
          <span className="font-mono">{progressPercent}%</span>

          {/* Badges with CONTRASTING COLORS for Lettre Cible & Compétence Ciblée */}
          <div className="flex items-center gap-1.5">
            {/* Lettre cible contrasting badge */}
            <span className="px-2.5 py-0.5 rounded-lg text-xs font-black bg-amber-500 text-white shadow-xs border border-amber-300">
              Lettre : {currentLetter.id.toUpperCase()}
            </span>

            {/* Compétence ciblée contrasting badge */}
            <span className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold border shadow-xs ${SKILL_THEMES[currentSkill].badgeClass}`}>
              {isUniqueSound(currentLetter.id) && currentSkill !== 'words'
                ? `Voyelles spécifiques : ${cardIndex + 1}/${cards.length}`
                : currentLetter.id === 'w' && currentSkill === 'vowel_single'
                ? `wa, wi : ${cardIndex + 1}/${cards.length}`
                : currentLetter.id === 'k' && currentSkill === 'vowel_single'
                ? `ka, ki : ${cardIndex + 1}/${cards.length}`
                : currentLetter.id === 'k' && currentSkill === 'vowel_multi'
                ? `koa : ${cardIndex + 1}/${cards.length}`
                : `${SKILL_THEMES[currentSkill].shortLabel} : ${cardIndex + 1}/${cards.length}`}
            </span>
          </div>
        </div>

        {/* Horizontal bar with point dot */}
        <div className="w-full h-2.5 bg-slate-200/90 dark:bg-slate-800 rounded-full overflow-hidden relative">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all duration-300 relative"
            style={{ width: `${progressPercent}%` }}
          >
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-emerald-600 rounded-full border-2 border-white shadow-xs"></div>
          </div>
        </div>
      </div>

      {/* ======================= MAIN FLASHCARD CONTAINER ======================= */}
      <main className="relative z-20 flex-1 flex flex-col items-center justify-center px-4 py-2 w-full max-w-md md:max-w-xl mx-auto">
        <div className="relative w-full">
          {/* Left Arrow Button (Précédent) */}
          <button
            onClick={handlePrevCard}
            className="absolute left-[-16px] md:left-[-22px] top-1/2 -translate-y-1/2 z-20 w-12 h-12 md:w-14 md:h-14 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white flex items-center justify-center shadow-lg shadow-orange-600/40 active:scale-95 transition-all cursor-pointer border-2 border-white"
            title="Précédent"
          >
            <ChevronLeft className="w-7 h-7 stroke-[3]" />
          </button>

          {/* Right Arrow Button (Suivant) */}
          <button
            onClick={handleNextCard}
            className="absolute right-[-16px] md:right-[-22px] top-1/2 -translate-y-1/2 z-20 w-12 h-12 md:w-14 md:h-14 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white flex items-center justify-center shadow-lg shadow-orange-600/40 active:scale-95 transition-all cursor-pointer border-2 border-white"
            title="Suivant"
          >
            <ChevronRight className="w-7 h-7 stroke-[3]" />
          </button>

          {/* Central Flashcard (Pas de bouton mot entier à l'intérieur) */}
          <div
            onClick={() => speakCurrentCard(0.8)}
            className={`w-full min-h-[300px] md:min-h-[360px] rounded-3xl p-6 md:p-8 flex flex-col items-center justify-center text-center transition-all cursor-pointer shadow-xl relative border-[5px] ${
              isDarkTheme
                ? 'bg-slate-900 border-[#F59E0B] shadow-amber-500/10'
                : 'bg-white border-[#F59E0B] shadow-amber-900/10'
            }`}
          >
            {/* Optional emoji for words */}
            {currentCard.emoji && (
              <span className="text-4xl md:text-5xl mb-3 animate-bounce">
                {currentCard.emoji}
              </span>
            )}

            {/* Display: WORDS with UN / UNE (NO border, NO box around un/une, NO example phrases) */}
            {currentCard.type === 'words' ? (
              <div className="flex flex-wrap items-center justify-center gap-2 my-2">
                {/* Clean UN / UNE text with NO border and NO background framing */}
                {currentCard.article && (
                  <span
                    className={`font-extrabold select-none ${
                      currentCard.article === 'un'
                        ? 'text-[#2563EB] dark:text-[#60A5FA]'
                        : 'text-[#DB2777] dark:text-[#F472B6]'
                    } ${getCardFontSize()} ${
                      scriptMode === 'cursive' ? 'font-cursive' : 'font-fredoka'
                    }`}
                  >
                    {formatScriptText(currentCard.article, scriptMode)}
                  </span>
                )}

                {/* Word displayed with syllables breakdown or as full continuous word */}
                {showSyllables && currentCard.syllables ? (
                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    {currentCard.syllables.map((syll, sIdx) => {
                      const containsTarget = syll.toLowerCase().includes(currentLetter.id.toLowerCase());
                      return (
                        <React.Fragment key={sIdx}>
                          {sIdx > 0 && (
                            <span className="text-slate-300 dark:text-slate-600 font-black text-2xl md:text-3xl select-none px-0.5">
                              ·
                            </span>
                          )}
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              speakSpecificSyllable(syll);
                            }}
                            title="Touche pour écouter cette syllabe"
                            className={`cursor-pointer hover:scale-105 active:scale-95 transition-transform ${
                              containsTarget
                                ? 'text-[#2563EB] dark:text-[#60A5FA] font-black underline decoration-blue-400 decoration-4 underline-offset-4'
                                : 'text-[#E11D48] dark:text-[#FB7185] font-bold'
                            } ${getCardFontSize()} ${
                              scriptMode === 'cursive' ? 'font-cursive' : 'font-fredoka'
                            }`}
                          >
                            {formatScriptText(syll, scriptMode)}
                          </span>
                        </React.Fragment>
                      );
                    })}
                  </div>
                ) : (
                  <span
                    className={`${getCardFontSize()} ${
                      scriptMode === 'cursive' ? 'font-cursive' : 'font-fredoka'
                    }`}
                  >
                    {renderHighlightedContinuousWord(currentCard.mainText, currentLetter.id)}
                  </span>
                )}
              </div>
            ) : (
              /* Display: SYLLABLES with contrasting colors for Target Consonant & Vowel */
              <div className="flex flex-col items-center justify-center my-2">
                <div className="flex items-center justify-center tracking-tight">
                  {/* Consonne cible / Blend in contrasting vibrant Blue */}
                  <span
                    className={`text-[#2563EB] dark:text-[#60A5FA] font-black drop-shadow-xs transition-transform transform active:scale-105 ${getCardFontSize()} ${
                      scriptMode === 'cursive' ? 'font-cursive' : 'font-fredoka'
                    }`}
                  >
                    {formatScriptText(currentCard.consonantPart || currentLetter.id, scriptMode)}
                  </span>

                  {/* Voyelle in contrasting vibrant Crimson Red */}
                  <span
                    className={`text-[#E11D48] dark:text-[#FB7185] font-black drop-shadow-xs transition-transform transform active:scale-105 ${getCardFontSize()} ${
                      scriptMode === 'cursive' ? 'font-cursive' : 'font-fredoka'
                    }`}
                  >
                    {formatScriptText(currentCard.vowelPart || '', scriptMode)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ======================= EVALUATION BUTTONS & DÉCOUPAGE PRÈS DE L'ÉCOUTE ======================= */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 md:gap-6 my-4 w-full">
          {/* Red X Button (Pas encore / À revoir) */}
          <button
            onClick={handleStumble}
            className="w-14 h-14 md:w-18 md:h-18 rounded-2xl bg-gradient-to-b from-[#EF4444] to-[#DC2626] text-white flex items-center justify-center text-3xl md:text-4xl shadow-lg shadow-rose-500/30 hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-rose-300"
            title="À revoir"
          >
            <X className="w-7 h-7 md:w-9 md:h-9 stroke-[3]" />
          </button>

          {/* NOUVEAU : Bouton Icône Découpage Syllabique PRÈS DE L'ICÔNE ÉCOUTER */}
          <button
            onClick={() => {
              soundEffects.playPop();
              setShowSyllables(!showSyllables);
            }}
            className={`w-14 h-14 md:w-18 md:h-18 rounded-2xl flex flex-col items-center justify-center shadow-lg transition-all cursor-pointer border-2 ${
              showSyllables
                ? 'bg-gradient-to-b from-indigo-500 to-indigo-700 text-white border-indigo-200 ring-4 ring-indigo-400/40 shadow-indigo-600/30 scale-105'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100'
            }`}
            title={showSyllables ? "Découpage syllabique actif (Touche pour mot entier)" : "Mot entier (Touche pour découper en syllabes)"}
          >
            <Scissors className="w-6 h-6 md:w-7 md:h-7" />
            <span className="text-[9px] font-black uppercase mt-0.5 tracking-tighter">
              {showSyllables ? 'Syllabes' : 'Entier'}
            </span>
          </button>

          {/* Yellow Audio Button (Écouter sur clic) */}
          <button
            onClick={() => speakCurrentCard(0.8)}
            className="w-14 h-14 md:w-18 md:h-18 rounded-2xl bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-white flex items-center justify-center text-3xl md:text-4xl shadow-lg shadow-amber-500/30 hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-amber-300"
            title="Écouter la prononciation"
          >
            <Volume2 className="w-7 h-7 md:w-9 md:h-9 stroke-[2.5] animate-pulse" />
          </button>

          {/* Green Check Button (Je sais !) */}
          <button
            onClick={handleKnown}
            className="w-14 h-14 md:w-18 md:h-18 rounded-2xl bg-gradient-to-b from-[#10B981] to-[#059669] text-white flex items-center justify-center text-3xl md:text-4xl shadow-lg shadow-emerald-500/30 hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-emerald-300"
            title="Bravo ! Je sais"
          >
            <Check className="w-7 h-7 md:w-9 md:h-9 stroke-[3.5]" />
          </button>
        </div>

        {/* ======================= TIMER BAR ======================= */}
        <div className="w-full flex items-center gap-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur rounded-2xl p-2.5 px-4 border border-amber-200 dark:border-slate-800 shadow-xs mb-3">
          {/* Reset icon */}
          <button
            onClick={handleResetTimer}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            title="Réinitialiser le chrono"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Progress fill */}
          <div className="flex-1 h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-100"
              style={{ width: `${Math.min(100, Math.max(0, (timeLeft / duration) * 100))}%` }}
            ></div>
          </div>

          {/* Timer text */}
          <div className="text-xs md:text-sm font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1 font-mono whitespace-nowrap">
            <span>⏱</span>
            <span>{timeLeft.toFixed(1)} s</span>
          </div>
        </div>

        {/* ======================= CONTROL BAR (AUTO-PLAY & DURATION) ======================= */}
        <div className="w-full flex items-center justify-between gap-3 mb-2">
          {/* Auto-play toggle button */}
          <button
            onClick={() => {
              soundEffects.playPop();
              setIsAutoPlay(!isAutoPlay);
            }}
            className={`flex-1 py-3 px-4 rounded-2xl font-extrabold text-sm md:text-base flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer ${
              isAutoPlay
                ? 'bg-amber-500 text-white shadow-amber-500/30 ring-2 ring-amber-300'
                : 'bg-[#059669] hover:bg-[#047857] text-white shadow-emerald-600/30'
            }`}
          >
            {isAutoPlay ? (
              <>
                <Pause className="w-5 h-5 fill-current" />
                <span>Arrêter</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 fill-current" />
                <span>Lecture automatique</span>
              </>
            )}
          </button>

          {/* Duration adjuster */}
          <div className="flex items-center gap-2 bg-amber-100 dark:bg-slate-900 border border-amber-300 dark:border-slate-800 rounded-2xl p-1.5 px-3">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Durée :
            </span>

            <button
              onClick={() => {
                soundEffects.playPop();
                setDuration((d) => Math.max(2, parseFloat((d - 1).toFixed(1))));
              }}
              className="w-7 h-7 rounded-xl bg-amber-200 dark:bg-slate-800 hover:bg-amber-300 flex items-center justify-center font-bold text-slate-800 dark:text-white cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>

            <span className="text-xs md:text-sm font-bold font-mono min-w-[32px] text-center text-slate-800 dark:text-white">
              {duration} s
            </span>

            <button
              onClick={() => {
                soundEffects.playPop();
                setDuration((d) => Math.min(20, parseFloat((d + 1).toFixed(1))));
              }}
              className="w-7 h-7 rounded-xl bg-amber-200 dark:bg-slate-800 hover:bg-amber-300 flex items-center justify-center font-bold text-slate-800 dark:text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      {/* ======================= BOTTOM BAR (PROGRESS & STUMBLE REVIEW) ======================= */}
      <footer className="relative z-30 max-w-md md:max-w-xl mx-auto w-full px-4 pb-3 pt-1 flex items-center justify-between gap-3">
        {/* Progress & Badges button */}
        <button
          onClick={() => {
            soundEffects.playPop();
            setShowBadgesModal(true);
          }}
          className="flex-1 py-2.5 px-3 rounded-2xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white font-bold text-xs md:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-blue-900/30 cursor-pointer active:scale-95 transition-all"
        >
          <span>🏆</span>
          <span>Mes Progrès & Badges</span>
          <span className="px-1.5 py-0.2 rounded-md bg-amber-400 text-slate-900 font-extrabold text-[11px]">
            {totalStars}
          </span>
        </button>

        {/* Stumble review button */}
        <button
          onClick={() => {
            soundEffects.playPop();
            setShowStumbleModal(true);
          }}
          className="flex-1 py-2.5 px-3 rounded-2xl bg-[#7C2D12] hover:bg-[#9A3412] text-white font-bold text-xs md:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-orange-950/30 cursor-pointer active:scale-95 transition-all"
        >
          <span>❎</span>
          <span>Cartes à réviser</span>
          <span className="px-1.5 py-0.2 rounded-md bg-rose-500 text-white font-extrabold text-[11px]">
            {stumbledItems.length}
          </span>
        </button>
      </footer>

      {/* ======================= RIGHT DRAWER (LES 3 COMPÉTENCES & 33 LETTRES/BLENDS) ======================= */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs transition-opacity">
          <div
            className={`w-full max-w-sm h-full p-4 md:p-6 overflow-y-auto flex flex-col justify-between shadow-2xl transition-transform ${
              isDarkTheme ? 'bg-slate-900 text-slate-100' : 'bg-[#FFFDF5] text-slate-900'
            }`}
          >
            <div>
              {/* Drawer Top Header */}
              <div className="flex items-center justify-between pb-4 border-b border-amber-200 dark:border-slate-800 mb-4">
                <h3 className="text-lg md:text-xl font-extrabold flex items-center gap-2">
                  <span className="text-2xl">🎯</span>
                  <span>Choisir la lettre & compétence</span>
                </h3>

                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Les 3 Compétences Ciblées (Une seule voyelle, Plus d'une voyelle, Mots) */}
              <div className="mb-5">
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wide">
                  Les 3 Compétences Ciblées :
                </div>

                <div className="flex flex-col gap-1.5">
                  {(['vowel_single', 'vowel_multi', 'words'] as SkillTab[]).map((tab) => {
                    const isSelected = currentSkill === tab;
                    const theme = SKILL_THEMES[tab];
                    const isUnique = isUniqueSound(currentLetter.id);
                    const isW = currentLetter.id === 'w';
                    const isK = currentLetter.id === 'k';

                    let label = theme.drawerLabel;
                    if (isUnique) {
                      if (tab === 'vowel_single') {
                        label = `1. Voyelles spécifiques (${UNIQUE_SOUND_VOWELS[currentLetter.id.toLowerCase() as UniqueSound].join(', ')})`;
                      } else if (tab === 'vowel_multi') {
                        label = `2. Plus d'une voyelle (Non applicable à ${currentLetter.id.toUpperCase()})`;
                      }
                    } else if (isW) {
                      if (tab === 'vowel_single') {
                        label = '1. Une seule voyelle (wa, wi)';
                      } else if (tab === 'vowel_multi') {
                        label = "2. Plus d'une voyelle (Non applicable à W)";
                      }
                    } else if (isK) {
                      if (tab === 'vowel_single') {
                        label = '1. Une seule voyelle (ka, ki)';
                      } else if (tab === 'vowel_multi') {
                        label = "2. Plus d'une voyelle (koa)";
                      }
                    }

                    const isDisabled = (isUnique || isW) && tab === 'vowel_multi';

                    return (
                      <button
                        key={tab}
                        onClick={() => {
                          if (isDisabled) {
                            setCurrentSkill('vowel_single');
                            setCardIndex(0);
                            soundEffects.playPop();
                            return;
                          }
                          setCurrentSkill(tab);
                          setCardIndex(0);
                          soundEffects.playPop();
                        }}
                        className={`px-3 py-2 rounded-xl text-xs font-extrabold transition-all text-left cursor-pointer border ${
                          isDisabled
                            ? 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-800 border-dashed text-slate-400'
                            : isSelected
                            ? theme.btnActiveClass
                            : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Category indicator badge */}
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-amber-900 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/80 px-2.5 py-0.5 rounded-full border border-amber-300 dark:border-amber-800">
                  ☀️ 33 Sons & Combinaisons
                </span>
                <span className="text-[11px] text-slate-400 font-bold">
                  {TARGET_LETTERS.length} éléments
                </span>
              </div>

              {/* Grid with 4 Pedagogical Sections: Simples, Digraphes, Combinaisons R, Combinaisons L */}
              <div className="max-h-[52vh] overflow-y-auto pr-1 space-y-4">
                {/* Section 1: Consonnes simples (14) */}
                <div>
                  <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1.5">
                    1. Consonnes simples (14)
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {TARGET_LETTERS.slice(0, 14).map((letter) => renderDrawerLetterButton(letter))}
                  </div>
                </div>

                {/* Section 2: Sons & Digraphes (6) */}
                <div>
                  <div className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1.5">
                    2. Sons & Digraphes (6 : C, CH, PH, G, GU, QU)
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {TARGET_LETTERS.slice(14, 20).map((letter) => renderDrawerLetterButton(letter))}
                  </div>
                </div>

                {/* Section 3: Combinaisons avec la lettre R (8) */}
                <div>
                  <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase mb-1.5 flex items-center gap-1">
                    <span>🌪️</span>
                    <span>3. Combinaisons avec R (BR, CR, DR, FR, GR, PR, TR, VR)</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {TARGET_LETTERS.slice(20, 28).map((letter) => renderDrawerLetterButton(letter))}
                  </div>
                </div>

                {/* Section 4: Combinaisons avec la lettre L (5) */}
                <div>
                  <div className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase mb-1.5 flex items-center gap-1">
                    <span>🫧</span>
                    <span>4. Combinaisons avec L (BL, CL, FL, GL, PL)</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {TARGET_LETTERS.slice(28).map((letter) => renderDrawerLetterButton(letter))}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom drawer tip */}
            <div className="pt-3 border-t border-amber-200 dark:border-slate-800 text-center text-xs text-slate-500">
              Sélectionne une lettre pour afficher ses cartes
            </div>
          </div>
        </div>
      )}

      {/* ======================= BADGES & PROGRESS MODAL ======================= */}
      {showBadgesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-sm w-full border-2 border-amber-300 shadow-2xl text-center">
            <div className="w-16 h-16 rounded-2xl bg-amber-500 text-white flex items-center justify-center text-3xl mx-auto mb-3 shadow-lg shadow-amber-500/30">
              🏆
            </div>
            <h3 className="text-xl font-bold mb-1 text-slate-900 dark:text-white">
              Tableau des Progrès
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Statistiques d'apprentissage de la lecture
            </p>

            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-slate-800 border border-amber-200 dark:border-slate-700">
                <div className="text-2xl font-bold text-amber-600">
                  {totalStars} ⭐️
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Cartes maîtrisées
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-orange-50 dark:bg-slate-800 border border-orange-200 dark:border-slate-700">
                <div className="text-2xl font-bold text-orange-600">
                  {TARGET_LETTERS.length} 🔤
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  Sons disponibles
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                soundEffects.playPop();
                confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
                setShowBadgesModal(false);
              }}
              className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm shadow-md cursor-pointer"
            >
              Fermer et continuer
            </button>
          </div>
        </div>
      )}

      {/* ======================= STUMBLE REVIEW MODAL ======================= */}
      {showStumbleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-sm w-full border-2 border-orange-300 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>❎</span>
                <span>Cartes à réviser ({stumbledItems.length})</span>
              </h3>
              <button
                onClick={() => setShowStumbleModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {stumbledItems.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-5xl mb-2">🎉</div>
                <div className="font-bold text-slate-800 dark:text-slate-200">
                  Aucune carte difficile !
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Tu as réussi toutes tes lectures sans hésitation !
                </div>
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto mb-4">
                {stumbledItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-orange-50 dark:bg-slate-800 border border-orange-200 dark:border-slate-700 flex items-center justify-between text-sm"
                  >
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {item.label}
                    </span>
                    <button
                      onClick={() => {
                        soundEffects.playPop();
                        speechService.speak(item.audioText, 0.8);
                      }}
                      className="p-1 rounded-lg bg-amber-500 text-white cursor-pointer hover:bg-amber-600 transition-colors"
                      title="Écouter"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => setShowStumbleModal(false)}
              className="w-full py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs cursor-pointer"
            >
              Fermer la liste
            </button>
          </div>
        </div>
      )}

      {/* ======================= HELP & METHOD GUIDE MODAL ======================= */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-md w-full border-2 border-amber-300 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>📖</span>
                <span>Guide de lecture interactive</span>
              </h3>
              <button
                onClick={() => setShowHelpModal(false)}
                className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs md:text-sm text-slate-700 dark:text-slate-300 max-h-72 overflow-y-auto mb-4">
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-slate-800 border border-emerald-200 dark:border-slate-700">
                <span className="font-bold text-emerald-900 dark:text-emerald-400 block mb-1">
                  1. Les 3 Compétences Ciblées
                </span>
                La lecture progresse naturellement à travers 3 étapes :
                Une seule voyelle (simples) → Plus d'une voyelle (sons complexes) → Mots avec un/une.
              </div>

              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-slate-800 border border-amber-200 dark:border-slate-700">
                <span className="font-bold text-amber-900 dark:text-amber-400 block mb-1">
                  2. Enchaînement automatique
                </span>
                À la fin d'une compétence, l'application passe automatiquement à la suivante, offrant une expérience de lecture fluide et ininterrompue.
              </div>

              <div className="p-3 rounded-2xl bg-indigo-50 dark:bg-slate-800 border border-indigo-200 dark:border-slate-700">
                <span className="font-bold text-indigo-900 dark:text-indigo-400 block mb-1">
                  3. Découpage près du haut-parleur
                </span>
                Le bouton ✂️ situé directement à côté du bouton écouter 🔊 permet d'activer ou désactiver instantanément le découpage en syllabes.
              </div>
            </div>

            <button
              onClick={() => setShowHelpModal(false)}
              className="w-full py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer"
            >
              Compris !
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // Helper function to render a drawer letter button
  function renderDrawerLetterButton(letter: TargetLetter) {
    const isSelected = currentLetter.id === letter.id;
    const isCompleted = knownCardIds.some((id) => id.startsWith(`${letter.id}_`));

    return (
      <button
        key={letter.id}
        onClick={() => {
          setCurrentLetter(letter);
          setCardIndex(0);
          soundEffects.playPop();
          setIsDrawerOpen(false);
        }}
        className={`relative flex flex-col items-center justify-center p-2.5 rounded-2xl border-2 transition-all transform cursor-pointer ${
          isSelected
            ? 'bg-[#F59E0B] text-slate-900 border-[#D97706] shadow-lg shadow-amber-500/30 scale-105 z-10'
            : 'bg-white dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700 shadow-2xs'
        }`}
      >
        {isCompleted && (
          <div className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[9px]">
            ✓
          </div>
        )}

        <span
          className={`text-xl md:text-2xl font-black leading-none ${
            isSelected ? 'text-amber-950' : 'text-slate-900 dark:text-white'
          } ${scriptMode === 'cursive' ? 'font-cursive text-2xl' : 'font-fredoka'}`}
        >
          {formatScriptText(letter.id, scriptMode)}
        </span>

        <span
          className={`text-[10px] font-bold mt-0.5 font-mono ${
            isSelected ? 'text-amber-900' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {letter.soundIpa}
        </span>
      </button>
    );
  }
};
