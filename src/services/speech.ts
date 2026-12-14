/**
 * Service de synthèse vocale et d'effets sonores pour l'apprentissage de la lecture
 */

class SoundService {
  private audioCtx: AudioContext | null = null;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  // Petit son pop joyeux pour le clic
  playPop() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.12);
    } catch {}
  }

  // Son de succès
  playSuccess() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      const now = ctx.currentTime;

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.12, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.25);
      });
    } catch {}
  }

  // Son doux d'erreur
  playOops() {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.2);

      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.22);
    } catch {}
  }
}

export const soundEffects = new SoundService();

/**
 * Service de synthèse vocale française
 */
class FrenchSpeechService {
  private selectedVoice: SpeechSynthesisVoice | null = null;
  private isVoiceLoaded = false;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.initVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.initVoices();
      };
    }
  }

  private initVoices() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const frVoices = voices.filter(v => v.lang.startsWith('fr'));
      const naturalFr = frVoices.find(v => 
        v.name.includes('Google') || 
        v.name.includes('Natural') || 
        v.name.includes('Amélie') || 
        v.name.includes('Thomas') || 
        v.name.includes('Audrey') ||
        v.name.includes('Aurelie')
      );
      this.selectedVoice = naturalFr || frVoices[0] || null;
      this.isVoiceLoaded = true;
    }
  }

  // Table phonétique minimale : UNIQUEMENT pour corriger les bugs de synthèse vocale
  // (ex: ne jamais lire "igrec", ni "e accent circonflexe", mais le son pur)
  // RÈGLE : Lire STRICTEMENT ce qui est écrit sans jamais substituer par d'autres mots entiers !
  // Table phonétique exhaustive pour une prononciation irréprochable en méthode syllabique
  private static readonly PHONETIC_MAP: Record<string, string> = {
    // 1. Voyelles isolées (sons purs)
    'y': 'i',
    'ê': 'haie',
    'è': 'haie',
    'é': 'et',
    'e': 'euh',
    'w': 'oua',

    // 2. Règle Digraphe PH
    'pha': 'fa',
    'phe': 'feu',
    'pho': 'faux', // Forêt [fo]
    'phy': 'fi',
    'phé': 'fée',

    // 3. Règle Digraphe QU
    'qua': 'ka',
    'que': 'keu',
    'qui': 'ki',

    // 4. Règle Digraphe CH
    'che': 'cheu',
    'choi': 'choix',
    'chieu': 'chieu',

    // 5. Syllabes avec 'oi' [wa]
    'boi': 'bois', // Bois [bwa]
    'noi': 'noix', // Noir
    'doi': 'doigt', // Doigt
    'poi': 'pois', // Poisson
    'joi': 'joie', // Joie
    'koi': 'quoi', // Koi
    'goi': 'gouat', // Goinfre
    'froi': 'froid', // Froid
    'proi': 'proie', // Proie
    'troi': 'trois', // Trois
    'floi': 'floi',

    // 6. Syllabes avec 'ei' [ɛ]
    'rei': 'raie', // Reine
    'nei': 'naît', // Neige
    'tei': 'taie', // Teinture
    'vei': 'vais', // Veiller
    'cei': 'sais', // Ceinture
    'gei': 'geai', // Geindre
    'frei': 'frais', // Freiner
    'plei': 'plaie', // Plein

    // 7. Syllabes avec 'ai' [ɛ]
    'fai': 'fais', // Fais [fɛ]
    'dai': 'dais', // Daim
    'tai': 'taie', // Taille
    'cai': 'quai', // Caisse
    'jai': 'geai', // Jaillir
    'pai': 'paix', // Pain
    'trai': 'trait', // Train

    // 8. Syllabes avec 'eu' [ø]
    'seu': 'ceux', // Ceux [sø]
    'neu': 'nœud', // Nœud [nø]
    'deu': 'deux', // Deux
    'teu': 'teux', // Teuton
    'veu': 'veux', // Veux
    'ceu': 'ceux', // Ceux

    // 9. Syllabes avec 'ui' [ɥi]
    'dui': 'duit', // Conduire
    'tui': 'tuit', // Tuile
    'jui': 'juit', // Juillet
    'crui': 'cruit', // Cruiser
    'clui': 'cluit', // Excluions

    // 10. Syllabes avec 'ie' [i] / 'ieu' [jø]
    'die': 'dieu', // Dieu
    'lie': 'lit', // Lien
    'pie': 'pie', // Pied
    'vie': 'vie', // Vie
    'cie': 'scie', // Ciel
    'gie': 'ji', // Magie
    'crie': 'crie', // Crier
    'prie': 'prie', // Prier
    'blie': 'blie', // Oublier
    'clie': 'clie', // Clie [kli]
    'glie': 'glie', // Sanglier
    'plie': 'plie', // Plier
    'tien': 'tien', // Soutien

    // Diphtongues ieu [jø] (comme dans mieux, dieu, lieu)
    'ieu': 'yeux',
    'mieu': 'mieux',
    'dieu': 'dieu',
    'lieu': 'lieu',
    'pieu': 'pieu',
    'vieu': 'vieux',
    'cieu': 'cieux',
    'tieu': 'sieux', // Tieu lu en [sjø] comme cieu (ambitieux)
    'sieux': 'sieux', // Prononciation [s] comme dans ambitieux

    // 11. Syllabes courtes avec 'o' [o]
    'fo': 'faux', // Forêt
    'lo': 'lot', // Loup / loto
    'to': 'tôt', // Tomate
    'ko': 'caut', // Koala
    'fro': 'frot', // Fromage
    'vro': 'vrot', // Vrombir
    'plau': 'plot', // Plausible
    'ceau': 'seau', // Sceau
    'teau': 'tôt', // Bateau

    // 12. Syllabes avec 'è' et 'ê' [ɛ]
    'fè': 'fais', // Fais [fɛ]
    'dè': 'dès', // Dèche
    'pè': 'paix', // Père
    'pê': 'paix', // Pêche
    'cè': 'sais', // Cèdre
    'gè': 'geai', // Algèbre
    'gê': 'geai', // Gêne
    'trè': 'très', // Très
    'trê': 'trait', // Trêve

    // 13. Syllabes spécifiques demandées
    've': 'veux', // Son pur [vø]/[və] sans épeler
    'cre': 'creux', // Son pur [kʁø]/[kʁə] sans épeler
    'creu': 'creux', // Creux /kʁø/
    'ca': 'cas', // Cadeau
    'ça': 'sa', // Ça [sa]
    'ço': 'seau', // Garçon, leçon [so]
    'cu': 'ku', // Cube, curieux [ky]
    'vra': 'vrac', // Vrai
    'cla': 'clat', // Classe /kla/
    'cli': 'clie', // Son pur /kli/ sans le son [k] final de clic
    'clu': 'clut', // Club, inclure /kly/
    'cly': 'clic', // Clystère
    'clio': 'clio', // Clio /kljo/
    'clia': 'clia', // Déplia /klja/
    'créa': 'créa', // Création /kʁea/
    'phra': 'fra', // Phrase /fʁa/
    'quo': 'caut', // Quota /ko/
    'quoi': 'quoi', // Pourquoi /kwa/
    'gla': 'glas', // Glace
    'wa': 'oua', // Wagon
    'we': 'ouè', // Week-end
    'wo': 'wok', // Wok
    'koa': 'koa',

    // 14. Sons 'e' caduc / muet [ə] pour les consonnes simples et combinées
    'be': 'beu',
    'fe': 'feu',
    'pe': 'peu',
    're': 'reu',
    'ge': 'jeu',
    'gue': 'gueu',
    'ke': 'keu',
    'bre': 'breu',
    'dre': 'dreu',
    'fre': 'freu',
    'gre': 'greu',
    'pre': 'preu',
    'tre': 'treu',
    'vre': 'vreu',
    'ble': 'bleu',
    'cle': 'cleu',
    'fle': 'fleu',
    'gle': 'gleu',
    'ple': 'pleu',

    // 15. Combinaisons avec i et y
    'bri': 'brie',
    'bry': 'brie',
    'pri': 'prie',
    'pry': 'prie',
    'fri': 'frit',
    'fry': 'frit',
    'vri': 'vrie',
    'vry': 'vrie',
    'dri': 'drie',
    'dry': 'drie',
    'cri': 'cri',
    'cry': 'cri',
    'tri': 'tri',
    'try': 'tri',
    'bli': 'blie',
    'bly': 'blie',
    'fli': 'flie',
    'fly': 'flie',
    'gli': 'glie',
    'gly': 'glie',

    // Syllabes rares avec ê ou è :
    'mê': 'mai',
    'bê': 'baie',
    'sê': 'sai',
    'rê': 'raie',
    'fê': 'fait',
    'nê': 'naît',
    'dê': 'dai',
    'lê': 'lai',
    'tê': 'taie',
    'jê': 'jet',
    'vê': 'vai',
    'crê': 'crai',
    'brê': 'brai',
    'drê': 'drai',
    'frê': 'frai',
    'grê': 'grai',
    'prê': 'prai',
    'vrê': 'vrai',
    'blê': 'blai',
    'clê': 'clai',
    'flê': 'flai',
    'glê': 'glai',
    'plê': 'plai',
  };

  /**
   * Nettoie et adapte le texte phonétiquement pour la synthèse vocale :
   * RÈGLE ABSOLUE : Lit UNIQUEMENT ce qui est écrit, sans inventer ni ajouter d'autres mots !
   */
  private cleanPhoneticSound(text: string): string {
    const trimmed = text.trim();
    const lower = trimmed.toLowerCase();

    // 1. Table phonétique exacte (prioritaire)
    if (FrenchSpeechService.PHONETIC_MAP[lower]) {
      return FrenchSpeechService.PHONETIC_MAP[lower];
    }

    // 2. Règle Y : Le Y voyelle fait le son [i] et ne doit JAMAIS être lu "igrec"
    // Exemple : "phy" -> "phi", "guy" -> "gui", "my" -> "mi"
    if (trimmed.length <= 6 && !trimmed.includes(' ') && /y$/i.test(trimmed)) {
      return trimmed.replace(/y$/i, 'i');
    }

    // 3. Règle Ê / È pour toute syllabe courte se terminant par ê ou è (prononcer [ɛ] sans épeler l'accent)
    if (trimmed.length <= 6 && !trimmed.includes(' ') && /[êè]$/i.test(trimmed)) {
      return trimmed.replace(/[êè]$/i, 'ai');
    }

    // 4. Règle générale de secours pour le 'e' ساكن en fin de syllabe courte (2 à 4 lettres)
    // S'il ne s'agit pas d'un mot français courant déjà auto-porteur, le transformer en son [ə] 'eu'
    if (trimmed.length >= 2 && trimmed.length <= 4 && !trimmed.includes(' ') && /e$/i.test(trimmed)) {
      const naturalFrenchWords = ['le', 'me', 'te', 'se', 'ce', 'ne', 'de', 'je', 'que'];
      if (!naturalFrenchWords.includes(lower)) {
        return trimmed.replace(/e$/i, 'eu');
      }
    }

    // Pour tout le reste : lire fidèlement
    return trimmed;
  }

  /**
   * Prononce un texte en français avec respect phonétique strict
   */
  speak(text: string, rate: number = 0.85, pitch: number = 1.05): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }

      window.speechSynthesis.cancel();

      const phoneticText = this.cleanPhoneticSound(text);
      const utterance = new SpeechSynthesisUtterance(phoneticText);
      utterance.lang = 'fr-FR';
      utterance.rate = rate;
      utterance.pitch = pitch;

      if (!this.selectedVoice) {
        this.initVoices();
      }
      if (this.selectedVoice) {
        utterance.voice = this.selectedVoice;
      }

      utterance.onend = () => {
        resolve();
      };

      utterance.onerror = () => {
        resolve();
      };

      window.speechSynthesis.speak(utterance);
    });
  }

  /**
   * Prononciation optimisée pour une syllabe isolée
   */
  speakSyllable(syllable: string, rate: number = 0.8) {
    soundEffects.playPop();
    return this.speak(syllable, rate, 1.05);
  }

  /**
   * Prononce le phonème de la lettre ou de la combinaison
   * Lit UNIQUEMENT le son de la consonne sans prononcer d'autre mot
   */
  speakLetterSound(letter: string) {
    soundEffects.playPop();
    const lower = letter.toLowerCase().trim();

    // Voyelles
    if (lower === 'y') return this.speak('i', 0.8, 1.05);
    if (lower === 'ê' || lower === 'è') return this.speak('haie', 0.8, 1.05);
    if (lower === 'é') return this.speak('et', 0.8, 1.05);
    if (lower === 'e') return this.speak('euh', 0.8, 1.05);
    if (lower === 'w') return this.speak('oua', 0.8, 1.05);

    // Phonèmes de consonnes : prononcer le son direct (ex: "che", "fe", "que", "gue", "cre")
    const consonantPhonics: Record<string, string> = {
      'm': 'me',
      'b': 'be',
      's': 'se',
      'r': 're',
      'f': 'fe',
      'n': 'ne',
      'd': 'de',
      'l': 'le',
      'p': 'pe',
      't': 'te',
      'j': 'je',
      'v': 've',
      'k': 'ke',
      'c': 'se',
      'ch': 'che',
      'ph': 'fe',
      'g': 'ge',
      'gu': 'gue',
      'qu': 'que',
      'cr': 'cre',
      'br': 'bre',
      'dr': 'dre',
      'fr': 'fre',
      'gr': 'gre',
      'pr': 'pre',
      'tr': 'tre',
      'vr': 'vre',
      'bl': 'ble',
      'cl': 'cle',
      'fl': 'fle',
      'gl': 'gle',
      'pl': 'ple',
    };

    const phoneticTarget = consonantPhonics[lower] || this.cleanPhoneticSound(letter);
    return this.speak(phoneticTarget, 0.8, 1.05);
  }

  /**
   * Arrête la lecture
   */
  stop() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}

export const speechService = new FrenchSpeechService();
