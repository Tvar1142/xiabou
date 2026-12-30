import json,re
rows=[l.rstrip('\n').split('\t') for l in open('authoring/lexicon.tsv')]
notes={
 '和':'Taiwan’s dictionary reading is hàn. You will hear hé just as often. Both are fine.',
 '喂':'Spoken with a rising tone on the phone.',
 '掰掰':'Borrowed from English “bye-bye”. The first syllable often rises when people say it.',
 '垃圾':'Taiwan says lè sè. Other places say lā jī.',
 '阿嬤':'From Taiwanese “a-má”. Many people let the last syllable fall, closer to ā mà.',
 '阿公':'From Taiwanese. Used for either grandfather.',
 '捷運':'Taiwan’s word for the metro.',
 '計程車':'Taiwan’s word for a taxi.',
 '機車':'Taiwan’s word for a scooter.',
 '便當':'From Japanese “bento”.',
 '老闆':'Also how you call the owner or cook in a small shop.',
 '姊姊':'Also written 姐姐. Taiwan’s schools teach 姊.',
 '姊':'Taiwan uses 姊 for a sister. The look-alike 姐 appears in 小姐 (Miss).',
 '塊':'Say 塊 for prices: 六十塊. Signs, menus and receipts print 元.',
 '元':'Used in print. When speaking, people say 塊.',
 '土司':'Also written 吐司.',
 '台':'Also written 臺 on official signs.',
 '台灣':'Also written 臺灣 on official signs.',
 '台北':'Also written 臺北 on official signs.',
 '兩':'Use 兩 to count two of something. Use 二 for the number itself.',
 '一':'Written with its dictionary tone here. In speech it becomes yí before a fourth tone and yì before the others.',
 '不':'Written with its dictionary tone here. In speech it becomes bú before another fourth tone.',
 '地/de':'The same character as 地 (ground), read lightly here.',
 '他':'Said exactly like 她, 它 and 牠. Only the writing differs.',
 '她':'Said exactly like 他, 它 and 牠. Only the writing differs.',
 '發票':'Most printed receipts in Taiwan double as lottery tickets.',
}
# Taiwan's textbooks print a neutral tone here; everyday speech in Taiwan keeps the full tone.
alt={'嘴巴':'zui3 ba5','衣服':'yi1 fu5','耳朵':'er3 duo5','早上':'zao3 shang5','晚上':'wan3 shang5','回來':'hui2 lai5','沒關係':'mei2 guan1 xi5','白天':'bai2 tian5','舒服':'shu1 fu5','窗戶':'chuang1 hu5','漂亮':'piao4 liang5','便宜':'pian2 yi5','對不起':'dui4 bu5 qi3','麻煩':'ma2 fan5','臭豆腐':'chou4 dou4 fu5','但是':'dan4 shi5','認識':'ren4 shi5','看看':'kan4 kan5','過來':'guo4 lai5','熱鬧':'re4 nao5','看見':'kan4 jian5','上來':'shang4 lai5'}
find={'姊姊':['姐姐','big sister'],'哥哥':['big brother'],'弟弟':['little brother'],'妹妹':['little sister'],'台灣':['臺灣'],'台北':['臺北'],'台中':['臺中'],'土司':['吐司'],'廁所':['bathroom','toilet','washroom'],
 '捷運':['subway','underground'],'捷運站':['subway station'],'阿公':['grandfather'],'阿嬤':['grandmother'],'手機':['cell phone','cellphone'],'計程車':['cab'],'機車':['motorbike','moped'],'錢':['cash'],'垃圾':['garbage','rubbish'],
 '冷氣':['ac','air conditioner'],'便當':['lunch box','bento'],'塊':['nt$'],'元':['nt$'],'爸爸':['daddy'],'媽媽':['mommy','mum'],'便利商店':['7-11','seven eleven'],'腳踏車':['bike'],'珍珠奶茶':['boba','pearl milk tea'],'對不起':['sorry'],'不好意思':['sorry'],'再見':['bye']}
lines=[]
for w,py,pos,en in rows:
    e={'py':py,'pos':pos,'en':en}
    if w in alt: e['alt']=alt[w]
    if w in find: e['find']=find[w]
    if w in notes: e['note']=notes[w]
    lines.append('  '+json.dumps(w,ensure_ascii=False)+': '+json.dumps(e,ensure_ascii=False))
open('src/content/lexicon.json','w').write('{\n'+',\n'.join(lines)+'\n}\n')
print(len(rows))
