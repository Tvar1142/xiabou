import type { Tone } from './phonetics.ts'

export type Pos = 'n' | 'v' | 'adj' | 'adv' | 't' | 'm' | 'num' | 'pron' | 'conj' | 'prep' | 'part' | 'ph' | 'name' | 'x'

export interface LexEntry { py: string; pos: Pos; en: string; alt?: string; note?: string; /** Other words people may search for */ find?: string[] }
export interface Symbol { s: string; group: 'initial' | 'medial' | 'final'; py: string; sound: string; say: string; solo: boolean; ex: string; tip: string; icon: string; /** Short English anchor, such as "b as in bed" */ like: string }
export interface ToneInfo { n: Tone; name: string; zh: string; mark: string; shown: string; shape: string; feel: string; ex: string; place: string; contour: [number, number][] }
export interface Component { id: string; from: string; en: string; hint: string }
export interface CharEntry { c: string; en: string; parts: string[]; near?: string[]; m: string; words: string[]; say?: string }
export interface VocabWord { w: string; icon?: string; swatch?: string; zh: string; en: string }
export interface Category { id: string; en: string; zh: string; icon: string; words: VocabWord[] }
export interface Phrase { zh: string; en: string; note?: string }
export interface PhraseGroup { id: string; en: string; zh: string; phrases: Phrase[] }
export interface Check { q: string; options: string[]; a: number; why: string }
export interface GrammarNote { id: string; title: string; point: string; body: string[]; examples: { zh: string; en: string; alt?: string[] }[]; checks: Check[] }
export interface Sentence { zh: string; en: string; alt?: string[]; /** Meaning of a word in this sentence, where the dictionary's first meaning would mislead */ gloss?: Record<string, string> }
export interface MiniStory { after: string; pic: string; lines: { zh: string; en: string }[]; q: string; options: string[]; a: number; why: string }
export interface Episode extends MiniStory { id: number; zh: string; en: string }
export interface RealThing { id: string; en: string; icon: string; lines: string[] }
export interface JoinedPart { part: string; about: string; items: { z: string; like: string; ex: string; note: string }[] }
export interface EarPair { id: string; kind: 'tone' | 'sound'; a: string; b: string; tip: string; /** Spelling to change, where the two never share an ending as written */ swap?: [string, string] }
export interface LookAlike { id: string; chars: string[]; tip: string; use: { c: string; zh: string; en: string }[] }
export interface Sign { zh: string; en: string; tone: 'green' | 'blue' | 'red' | 'yellow' | 'plain'; need: string; where: string; /** Signs in one group could answer each other’s need, so they never appear together */ group?: string; note?: string }
export interface SentenceGroup { id: string; en: string; zh: string; sentences: Sentence[] }
export interface ReadingQuestion { q: string; en?: string; options: string[]; a: number; zh?: boolean; why?: string }
export interface Line { who: string; me?: boolean; zh: string; en: string }
export interface Conversation { id: string; en: string; zh: string; setting: string; icon: string; style?: 'chat'; lines: Line[]; questions: ReadingQuestion[] }
export type Block =
  | { t: 'p'; s: { zh: string; en: string }[] }
  | { t: 'h'; zh: string; en: string }
  | { t: 'signs'; s: { zh: string; en: string; tone: 'green' | 'blue' | 'red' | 'yellow' | 'plain' }[] }
  | { t: 'menu'; s: { zh: string; en: string; price: number }[] }
  | { t: 'chat'; s: Line[] }
export interface Reading { id: string; level: 7 | 8; kind: string; en: string; zh: string; blurb: string; note?: string; blocks: Block[]; questions: ReadingQuestion[] }

interface LessonBase { id: string; title: string; sub: string; /** Share of first answers needed, when it isn’t the usual 80% */ pass?: number }
export type Lesson = LessonBase & (
  | { type: 'zhuyin'; symbols: string[] }
  | { type: 'tones' }
  | { type: 'blend'; words: string[] }
  | { type: 'joined' }
  | { type: 'characters'; chars: string[] }
  | { type: 'components'; ids: string[] }
  | { type: 'words'; category: string; words: string[] }
  | { type: 'phrases'; group: string }
  | { type: 'grammar'; note: string }
  | { type: 'sentences'; group: string }
  | { type: 'conversation'; ref: string }
  | { type: 'reading'; ref: string }
  | { type: 'checkpoint'; level: number }
)
export interface Level { id: number; en: string; zh: string; goal: string; lessons: Lesson[] }

export type ItemKind = 'z' | 'c' | 'w' | 'p' | 'k'
/** One thing the learner can know: a symbol, character, word, phrase or building block. */
export interface Item {
  id: string
  kind: ItemKind
  /** Display text, without spaces */
  zh: string
  /** Tokenized text as written in the content files */
  src: string
  /** Numbered pinyin; empty for bare Zhuyin symbols */
  py: string
  alt?: string
  en: string
  pos?: Pos
  icon?: string
  swatch?: string
  say: string
  /** False when a voice cannot say it reliably on its own */
  solo: boolean
  note?: string
  example?: { zh: string; en: string }
}
