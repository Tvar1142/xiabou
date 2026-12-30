/** Sentences in the content files are words separated by spaces: "我 想 喝 水。" */
export type Token = { kind: 'word'; key: string; text: string; /** Which Chinese character of the whole text it starts at */ at?: number } | { kind: 'other'; text: string }

const HAN = /[\u3400-\u9fff]/

export function tokenize(src: string): Token[] {
  const out: Token[] = []
  for (const chunk of src.split(/\s+/)) {
    for (const m of chunk.matchAll(/([\u3400-\u9fff]+)(\/[a-z]+)?|[^\u3400-\u9fff]+/g)) {
      if (m[1]) out.push({ kind: 'word', key: m[0], text: m[1] })
      else out.push({ kind: 'other', text: m[0] })
    }
  }
  return out
}

export const words = (src: string) => tokenize(src).filter((t) => t.kind === 'word')
export const plain = (src: string) => tokenize(src).map((t) => t.text).join('')
export const hanChars = (src: string) => [...plain(src)].filter((c) => HAN.test(c))
export const isHan = (c: string) => HAN.test(c)
