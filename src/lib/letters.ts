import type { CategoryDef, LanguageMode, LetterEntry } from '../types/game';

/**
 * Note: `fa` stays populated on category definitions for Firestore schema compatibility,
 * while the UI exclusively renders English labels (`en`) and handcrafted pixel icons.
 */
export const DEFAULT_CATEGORIES: CategoryDef[] = [
  { id: 'name', en: 'Name', fa: 'Name', icon: 'USER' },
  { id: 'lastname', en: 'Last Name', fa: 'Last Name', icon: 'BADGE' },
  { id: 'city', en: 'City', fa: 'City', icon: 'CITY' },
  { id: 'country', en: 'Country', fa: 'Country', icon: 'GLOBE' },
  { id: 'food', en: 'Food', fa: 'Food', icon: 'FOOD' },
  { id: 'animal', en: 'Animal', fa: 'Animal', icon: 'PAW' },
  { id: 'object', en: 'Object', fa: 'Object', icon: 'BOX' },
  { id: 'color', en: 'Color', fa: 'Color', icon: 'PALETTE' },
];

export const BONUS_CATEGORIES: CategoryDef[] = [
  { id: 'fruit', en: 'Fruit', fa: 'Fruit', icon: 'APPLE' },
  { id: 'flower', en: 'Flower', fa: 'Flower', icon: 'FLOWER' },
  { id: 'car', en: 'Car', fa: 'Car', icon: 'CAR' },
  { id: 'job', en: 'Job', fa: 'Job', icon: 'TOOL' },
  { id: 'movie', en: 'Movie / Show', fa: 'Movie', icon: 'FILM' },
  { id: 'celebrity', en: 'Celebrity', fa: 'Celebrity', icon: 'STAR' },
];

export const ENGLISH_LETTERS: LetterEntry[] = [
  { id: 'en-a', display: 'A', latin: 'A', prefixes: ['a'], hintEn: 'Aria • Athens • Apple' },
  { id: 'en-b', display: 'B', latin: 'B', prefixes: ['b'], hintEn: 'Berlin • Bear • Bread' },
  { id: 'en-c', display: 'C', latin: 'C', prefixes: ['c'], hintEn: 'Canada • Cat • Coffee' },
  { id: 'en-d', display: 'D', latin: 'D', prefixes: ['d'], hintEn: 'Dubai • Dolphin • Drum' },
  { id: 'en-e', display: 'E', latin: 'E', prefixes: ['e'], hintEn: 'Egypt • Eagle • Emerald' },
  { id: 'en-f', display: 'F', latin: 'F', prefixes: ['f'], hintEn: 'France • Fox • Fig' },
  { id: 'en-g', display: 'G', latin: 'G', prefixes: ['g'], hintEn: 'Greece • Giraffe • Green' },
  { id: 'en-h', display: 'H', latin: 'H', prefixes: ['h'], hintEn: 'Hungary • Hawk • Honey' },
  { id: 'en-i', display: 'I', latin: 'I', prefixes: ['i'], hintEn: 'Italy • Iguana • Indigo' },
  { id: 'en-j', display: 'J', latin: 'J', prefixes: ['j'], hintEn: 'Japan • Jaguar • Jacket' },
  { id: 'en-k', display: 'K', latin: 'K', prefixes: ['k'], hintEn: 'Kenya • Koala • Kiwi' },
  { id: 'en-l', display: 'L', latin: 'L', prefixes: ['l'], hintEn: 'London • Lion • Lemon' },
  { id: 'en-m', display: 'M', latin: 'M', prefixes: ['m'], hintEn: 'Madrid • Monkey • Mango' },
  { id: 'en-n', display: 'N', latin: 'N', prefixes: ['n'], hintEn: 'Norway • Narwhal • Noodle' },
  { id: 'en-o', display: 'O', latin: 'O', prefixes: ['o'], hintEn: 'Oslo • Otter • Orange' },
  { id: 'en-p', display: 'P', latin: 'P', prefixes: ['p'], hintEn: 'Paris • Panda • Pizza' },
  { id: 'en-r', display: 'R', latin: 'R', prefixes: ['r'], hintEn: 'Rome • Rabbit • Ruby' },
  { id: 'en-s', display: 'S', latin: 'S', prefixes: ['s'], hintEn: 'Spain • Shark • Soup' },
  { id: 'en-t', display: 'T', latin: 'T', prefixes: ['t'], hintEn: 'Tokyo • Tiger • Teal' },
  { id: 'en-u', display: 'U', latin: 'U', prefixes: ['u'], hintEn: 'Uruguay • Urchin • Umbrella' },
  { id: 'en-v', display: 'V', latin: 'V', prefixes: ['v'], hintEn: 'Vienna • Viper • Vanilla' },
  { id: 'en-w', display: 'W', latin: 'W', prefixes: ['w'], hintEn: 'Warsaw • Whale • Waffle' },
  { id: 'en-y', display: 'Y', latin: 'Y', prefixes: ['y'], hintEn: 'Yemen • Yak • Yellow' },
  { id: 'en-z', display: 'Z', latin: 'Z', prefixes: ['z'], hintEn: 'Zurich • Zebra • Zucchini' },
];

export const MIXED_LETTERS: LetterEntry[] = [
  { id: 'mix-a', display: 'A / آ', farsi: 'آ / ا', latin: 'A', prefixes: ['ا', 'a'], hintEn: 'Aria • Apple • Alef' },
  { id: 'mix-b', display: 'B / ب', farsi: 'ب', latin: 'B', prefixes: ['ب', 'b'], hintEn: 'Berlin • Bread • Beh' },
  { id: 'mix-p', display: 'P / پ', farsi: 'پ', latin: 'P', prefixes: ['پ', 'p'], hintEn: 'Paris • Panda • Peh' },
  { id: 'mix-t', display: 'T / ت', farsi: 'ت', latin: 'T', prefixes: ['ت', 'ط', 't'], hintEn: 'Tokyo • Tiger • Teh' },
  { id: 'mix-j', display: 'J / ج', farsi: 'ج', latin: 'J', prefixes: ['ج', 'j'], hintEn: 'Japan • Jacket • Jim' },
  { id: 'mix-ch', display: 'CH / چ', farsi: 'چ', latin: 'CH', prefixes: ['چ', 'ch'], hintEn: 'Chicago • Cheese • Cheh' },
  { id: 'mix-d', display: 'D / د', farsi: 'د', latin: 'D', prefixes: ['د', 'd'], hintEn: 'Dubai • Dolphin • Dal' },
  { id: 'mix-r', display: 'R / ر', farsi: 'ر', latin: 'R', prefixes: ['ر', 'r'], hintEn: 'Rome • Red • Reh' },
  { id: 'mix-z', display: 'Z / ز', farsi: 'ز', latin: 'Z', prefixes: ['ز', 'ذ', 'ض', 'ظ', 'z'], hintEn: 'Zurich • Zebra • Zeh' },
  { id: 'mix-s', display: 'S / س', farsi: 'س', latin: 'S', prefixes: ['س', 'ص', 'ث', 's'], hintEn: 'Spain • Soup • Sin' },
  { id: 'mix-sh', display: 'SH / ش', farsi: 'ش', latin: 'SH', prefixes: ['ش', 'sh'], hintEn: 'Shanghai • Shark • Shin' },
  { id: 'mix-f', display: 'F / ف', farsi: 'ف', latin: 'F', prefixes: ['ف', 'f'], hintEn: 'France • Fig • Feh' },
  { id: 'mix-k', display: 'K·C / ک', farsi: 'ک', latin: 'K / C', prefixes: ['ک', 'ق', 'k', 'c'], hintEn: 'Canada • Kiwi • Kaf' },
  { id: 'mix-g', display: 'G / گ', farsi: 'گ', latin: 'G', prefixes: ['گ', 'غ', 'g'], hintEn: 'Greece • Green • Gaf' },
  { id: 'mix-l', display: 'L / ل', farsi: 'ل', latin: 'L', prefixes: ['ل', 'l'], hintEn: 'London • Lemon • Lam' },
  { id: 'mix-m', display: 'M / م', farsi: 'م', latin: 'M', prefixes: ['م', 'm'], hintEn: 'Madrid • Mango • Mim' },
  { id: 'mix-n', display: 'N / ن', farsi: 'ن', latin: 'N', prefixes: ['ن', 'n'], hintEn: 'Norway • Noodle • Nun' },
  { id: 'mix-v', display: 'V·W / و', farsi: 'و', latin: 'V / W', prefixes: ['و', 'v', 'w'], hintEn: 'Vienna • Whale • Vav' },
  { id: 'mix-h', display: 'H / ه', farsi: 'ه', latin: 'H', prefixes: ['ه', 'ح', 'h'], hintEn: 'Hungary • Honey • Heh' },
  { id: 'mix-y', display: 'Y / ی', farsi: 'ی', latin: 'Y', prefixes: ['ی', 'y'], hintEn: 'Yemen • Yellow • Yeh' },
];

export const FARSI_LETTERS: LetterEntry[] = [
  { id: 'fa-alef', display: 'آ / ا', farsi: 'آ / ا', prefixes: ['ا'], hintEn: 'Alef' },
  { id: 'fa-be', display: 'ب', farsi: 'ب', prefixes: ['ب'], hintEn: 'Beh' },
  { id: 'fa-pe', display: 'پ', farsi: 'پ', prefixes: ['پ'], hintEn: 'Peh' },
  { id: 'fa-te', display: 'ت', farsi: 'ت', prefixes: ['ت'], hintEn: 'Teh' },
  { id: 'fa-jim', display: 'ج', farsi: 'ج', prefixes: ['ج'], hintEn: 'Jim' },
  { id: 'fa-che', display: 'چ', farsi: 'چ', prefixes: ['چ'], hintEn: 'Cheh' },
  { id: 'fa-he', display: 'ح', farsi: 'ح', prefixes: ['ح'], hintEn: 'Heh' },
  { id: 'fa-khe', display: 'خ', farsi: 'خ', prefixes: ['خ'], hintEn: 'Kheh' },
  { id: 'fa-dal', display: 'د', farsi: 'د', prefixes: ['د'], hintEn: 'Dal' },
  { id: 'fa-re', display: 'ر', farsi: 'ر', prefixes: ['ر'], hintEn: 'Reh' },
  { id: 'fa-ze', display: 'ز', farsi: 'ز', prefixes: ['ز'], hintEn: 'Zeh' },
  { id: 'fa-sin', display: 'س', farsi: 'س', prefixes: ['س'], hintEn: 'Sin' },
  { id: 'fa-shin', display: 'ش', farsi: 'ش', prefixes: ['ش'], hintEn: 'Shin' },
  { id: 'fa-sad', display: 'ص', farsi: 'ص', prefixes: ['ص'], hintEn: 'Sad' },
  { id: 'fa-ta', display: 'ط', farsi: 'ط', prefixes: ['ط'], hintEn: 'Tah' },
  { id: 'fa-ein', display: 'ع', farsi: 'ع', prefixes: ['ع'], hintEn: 'Eyn' },
  { id: 'fa-fe', display: 'ف', farsi: 'ف', prefixes: ['ف'], hintEn: 'Feh' },
  { id: 'fa-qaf', display: 'ق', farsi: 'ق', prefixes: ['ق'], hintEn: 'Qaf' },
  { id: 'fa-kaf', display: 'ک', farsi: 'ک', prefixes: ['ک'], hintEn: 'Kaf' },
  { id: 'fa-gaf', display: 'گ', farsi: 'گ', prefixes: ['گ'], hintEn: 'Gaf' },
  { id: 'fa-lam', display: 'ل', farsi: 'ل', prefixes: ['ل'], hintEn: 'Lam' },
  { id: 'fa-mim', display: 'م', farsi: 'م', prefixes: ['م'], hintEn: 'Mim' },
  { id: 'fa-nun', display: 'ن', farsi: 'ن', prefixes: ['ن'], hintEn: 'Nun' },
  { id: 'fa-vav', display: 'و', farsi: 'و', prefixes: ['و'], hintEn: 'Vav' },
  { id: 'fa-heh', display: 'ه', farsi: 'ه', prefixes: ['ه'], hintEn: 'Heh' },
  { id: 'fa-ye', display: 'ی', farsi: 'ی', prefixes: ['ی'], hintEn: 'Yeh' },
];

export function getLetterPool(mode: LanguageMode): LetterEntry[] {
  if (mode === 'farsi') return FARSI_LETTERS;
  if (mode === 'english') return ENGLISH_LETTERS;
  return MIXED_LETTERS;
}

export function pickNextLetter(mode: LanguageMode, usedIds: string[]): LetterEntry {
  const pool = getLetterPool(mode);
  const remaining = pool.filter((l) => !usedIds.includes(l.id));
  const source = remaining.length > 0 ? remaining : pool;
  return source[Math.floor(Math.random() * source.length)];
}

export interface AvatarDef {
  id: string;
  label: string;
  cheer: string;
  bg: string;
}

export const AVATARS: AvatarDef[] = [
  { id: 'persian-cat', label: 'Pishi', cheer: 'MEOW!', bg: '#F4B41B' },
  { id: 'pomegranate', label: 'Ruby', cheer: '15 PTS!', bg: '#E63946' },
  { id: 'tea-glass', label: 'Chai', cheer: 'HOT!', bg: '#2A9D8F' },
  { id: 'saffron-king', label: 'King', cheer: 'CROWN ME!', bg: '#2B59C3' },
  { id: 'arcade-bot', label: 'BitBot', cheer: 'BEEP!', bg: '#E76F51' },
  { id: 'pixel-knight', label: 'Knight', cheer: 'ONWARD!', bg: '#457B9D' },
  { id: 'desert-fox', label: 'Foxy', cheer: 'FAST!', bg: '#D97706' },
  { id: 'astro-kid', label: 'Astro', cheer: 'BLAST OFF!', bg: '#1D3557' },
];
