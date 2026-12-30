/**
 * Chooses between a character's readings by looking at the words around it:
 * 還 is hái in 還好 but huán in 還我錢. Used only for text the learner pastes in,
 * since every reading in the lessons is written by hand.
 *
 * Each rule is [character, test, reading]. The first test that passes wins, and
 * with no match the dictionary's usual reading stands.
 */
interface Around {
  /** Words before and after, empty at a break */
  p: string; n: string; nn: string; pp: string
  start: boolean; end: boolean
}
const PRON = new Set('我 你 妳 他 她 它 您 我們 你們 他們 她們 妳們 咱們 大家 誰 自己 人家 老師 媽媽 爸爸 醫生'.split(' '))
const people = (w: string) => PRON.has(w) || /[人們生友子孩]$/.test(w)
const NUM = /^[一二三四五六七八九十百千萬兩幾半\d]/
const PLACE = /[市縣鄉鎮村里區校院所局處隊班組社團店廠站行會台部長]$/
const MONEY = /^(錢|書|款|車|東西|房|貨|給|清|回|債|我|你|妳|他|她|了|一本|卡|雨傘|傘)/
const VERBISH = /^[走跑說看聽寫吃喝笑哭想問做坐站等睡玩工讀學唱跳點拿放開關推拉打告回過生活搖轉飛動往向把對給跟在準地努享度進出離爬講罵叫念唸教排練]/

const RULES: [string, (t: Around) => boolean, string][] = [
  ['還', (t) => /^(沒|還沒|要|不|未|快|該|得)$/.test(t.p) && /^(完|清|的|嗎|給|了)/.test(t.n) || (t.p === '不' && t.pp === '還') || MONEY.test(t.n) && !/^(了|在)$/.test(t.p) || (t.end && /^(沒|還沒|要|歸|不|未|沒有|快|該|得)$/.test(t.p)), 'huan2'],
  ['長', (t) => (t.n === '到' && /^(這|那|多|幾|\d|[一二三四五六七八九十])/.test(t.nn)) || /^(得|大|高|胖|出|滿|成|了|肉|痘|頭髮|在|這|那|蟲|草|牙)/.test(t.n) && !/^(很|太|好|最|更|不|比較|多|有點|身|專|這麼|那麼|越)$/.test(t.p) || (PLACE.test(t.p) && t.p.length > 1 && !NUM.test(t.n)), 'zhang3'],
  ['教', (t) => people(t.n) || PRON.has(t.p) || /^(書|課|了|過|得|中文|英文|國文|數學|會|一|什麼|完|小|學|琴|鋼琴|游泳|開車|做|寫|怎麼)/.test(t.n) || people(t.p), 'jiao1'],
  ['地', (t) => /(.)\1$/.test(t.p) || (/^(很|非常|更|太|好|越來越)$/.test(t.pp) && t.p.length === 1 && !t.end) || (/[心興靜急速鬆細力真重怒動常意奮氣望張婉單密烈快慢聲語步切致自然]$/.test(t.p) && t.p.length > 1 && !t.end && VERBISH.test(t.n)), 'de5'],
  ['曾', (t) => /^(先生|小姐|太太|老師|醫師|醫生|主任|經理|同學|阿姨|伯伯)/.test(t.n), 'zeng1'],
  ['得', (t) => t.n === '先' || (t.start || PRON.has(t.p) || /^(又|就|都|總|還|也|可|必|非|現在|今天|明天|只)$/.test(t.p)) && !/^(很|到|了|過|第|獎|分|冠|病|癌|流感|肺炎|腸病毒|新冠|意|知|太|不|這|那|好|像)/.test(t.n) && !t.end, 'dei3'],
  ['得', (t) => /^(了|到|過|第|獎|分|冠|病|知|癌|流感|肺炎|獎金)/.test(t.n) && !VERBISH.test(t.p), 'de2'],
  ['著', (t) => /^(不|得|沒)$/.test(t.p) && /[睡找買用碰點猜摸]$/.test(t.pp), 'zhao2'],
  ['空', (t) => /^(的|了|盒|瓶|罐|房|箱|車|杯|碗|桶|袋|屋|肚|手|腹|著|桌|教室|椅)/.test(t.n) || /^(是|清|放|買|撲|成)$/.test(t.p), 'kong1'],
  ['中', (t) => /^(了|獎|頭獎|樂透|發票|大獎|毒|暑|計|風|彈|標|邪|槍|一|三|兩|二獎|統一發票)/.test(t.n) && !/(.)(間|心|年)$/.test(t.p) && (t.start || !/[家校店國內途過程生人手]$/.test(t.p)), 'zhong4'],
  ['種', (t) => /^(下去|下|在|花|樹|菜|田|了|出|過|的|滿|草|水稻|稻|茶|水果|番茄|地)/.test(t.n) && !/^(這|那|一|各|哪|每|兩|幾|多|某|此|品|何|三|四)/.test(t.p) || /^(好|難|不要|會|想|愛)$/.test(t.p), 'zhong4'],
  ['數', (t) => /^(到|一|數|不|了|錢|羊|給|清|看|完|出|過|著|三|星星|人頭)/.test(t.n) || t.p === '一' && t.pp === '數', 'shu3'],
  ['切', (t) => /^(得|起來|菜|肉|成|塊|開|一|兩|半|絲|片|丁|蛋糕|水果|斷|掉|好|碎|到|下|水|小|蔥|洋蔥|蘋果|西瓜|了|的|完|薄|厚|兩半|三)/.test(t.n), 'qie1'],
  ['塞', (t) => /^(很|超|好|太|超級|又|有點|會|會不會|真|都|最|不|非常|大)$/.test(t.p) || /^(車|住|到|了|滿|進|在|爆|給|翻)/.test(t.n), 'sai1'],
  // 請假, 重新, 跌倒: common enough in chat to be worth a rule each
  ['假', (t) => /^(請|放|休|天|病|事|特休|產|補)$/.test(t.p), 'jia4'],
  ['重', (t) => /^(來|做|寫|新|考|算|拍|講|排|辦|開|發|看|聽|打|貼|灌)/.test(t.n) && !/^(很|太|好|更|最|這麼|那麼|不|有點|超)$/.test(t.p), 'chong2'],
  ['倒', (t) => /^(了|在|下|閉|地|店)/.test(t.n) && !/^(水|茶|垃圾|反)$/.test(t.p) && !/^(垃圾|水|茶|一|兩|三|半|杯|碗)/.test(t.nn), 'dao3'],
  ['調', (t) => /^(音量|溫度|冷氣|小|大|高|低|時間|鬧鐘|好|成|整|亮|暗|味)/.test(t.n), 'tiao2'],
  ['覺', (t) => /^(好|一|個|睡|頓|大|回籠|午|懶)$/.test(t.p), 'jiao4'],
  ['吐', (t) => /^(舌|槽|司|痰|口水|露)/.test(t.n), 'tu3'],
  ['處', (t) => /^(之|何|各|一|多|到|兩|好|壞|用|別|該|此)$/.test(t.p), 'chu4'],
  ['了', (t) => /^(不|得)$/.test(t.p) && t.pp !== '' && !/[極好對走忘夠累]$/.test(t.pp) && !(t.p === '得' && !/^[吃受忘做贏跑喝]$/.test(t.pp)), 'liao3'],
  ['為', (t) => PRON.has(t.n) || /^(什麼|何|此|了|大家|您|孩子|民)/.test(t.n) && !/^(成|作|稱|認|以|設|改|變|定|視|列)$/.test(t.p), 'wei4'],
  ['行', (t) => /^(一|兩|二|三|四|五|每|第一|第二|這|那|幾|下|上|銀|換|同|本|各)$/.test(t.p) && !/^(不|嗎|吧|啊)/.test(t.n) || /^(字|文字)/.test(t.n), 'hang2'],
  ['彈', (t) => /^(吉他|鋼琴|琴|烏克麗麗|一|得|了|奏|過|完|給|貝斯|古箏|不|著)/.test(t.n), 'tan2'],
  ['量', (t) => /^(體溫|血壓|身高|體重|一|了|好|到|完|過|腰|尺寸|額溫)/.test(t.n), 'liang2'],
  ['載', (t) => PRON.has(t.n) || people(t.n) || /^(客|貨|到|著|了|滿|去)/.test(t.n), 'zai4'],
  ['吐', (t) => /^(想|要|快|又|會|嘔|一直|都|快要|開始|拉肚子)$/.test(t.p) || /^(了|血|奶|出來|得)/.test(t.n), 'tu4'],
  ['盛', (t) => /^(飯|湯|好|滿|起|到|了|出|一|菜|在|入|裝|盤)/.test(t.n), 'cheng2'],
  ['撒', (t) => /^(鹽|上|在|了|一|些|點|胡椒|糖|滿|下|花|粉|蔥花|種|到)/.test(t.n), 'sa3'],
  ['哄', (t) => people(t.n) || /^(睡|騙|他|她|小|孩|寶寶|了|得)/.test(t.n), 'hong3'],
]

const HAN = /[\u3400-\u9fff\d]/
/** For each word, a different reading than the dictionary's if the neighbours ask for one. */
export function inContext(words: string[]): (string | null)[] {
  return words.map((w, i) => {
    if (w.length !== 1 || !RULES.some((r) => r[0] === w)) return null
    const at = (k: number) => (words[k] && HAN.test(words[k]) ? words[k] : '')
    const p = at(i - 1), n = at(i + 1)
    const t: Around = { p, n, nn: n ? words[i + 2] ?? '' : '', pp: p ? at(i - 2) : '', start: !p, end: !n }
    return RULES.find((r) => r[0] === w && r[1](t))?.[2] ?? null
  })
}
