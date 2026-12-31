import json
import re
from pathlib import Path

import cmudict
import spacy

root = Path(__file__).resolve().parent
nlp = spacy.load('en_core_web_sm', disable=['ner'])
dictionary = cmudict.dict()
sounds = dict(zip('AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH'.split(), 'ɑ æ ʌ ɔ aʊ aɪ b tʃ d ð ɛ ɝ eɪ f ɡ h ɪ i dʒ k l m n ŋ oʊ ɔɪ p ɹ s ʃ t θ ʊ u v w j z ʒ'.split(),strict=True))
dictionary.update({word:[phones.split()] for word,phones in {
    'maths':'M AE1 TH S',
    'ai':'EY1 AY1','chatbot':'CH AE1 T B AA2 T','dafen':'D AA1 F AH0 N','xingrong':'SH IH1 NG R AO2 NG',
    'durian':'D UH1 R IY0 AH0 N','immersing':'IH0 M ER1 S IH0 NG','record':'R IH0 K AO1 R D',
    'project':'P R AA1 JH EH0 K T','use':'Y UW1 Z','read':'R IY1 D','the':'DH AH0','a':'AH0'
}.items()})
numbers=dict(zip('8 10 15 18 30 2015 2019 2020'.split(),['eight','ten','fifteen','eighteen','thirty','twenty fifteen','twenty nineteen','twenty twenty']))
def pronunciation(word):
    overrides={'engineer':'ˌɛn·dʒə·ˈnɪɹ','display':'dɪ·ˈspleɪ','improve':'ɪm·ˈpɹuv','project':'ˈpɹɑ·dʒɛkt','survey':'ˈsɝ·veɪ','discount':'ˈdɪs·kaʊnt','transport':'ˈtɹæns·pɔɹt','projects':'ˈpɹɑ·dʒɛkts','control':'kən·ˈtɹoʊl','explain':'ɪk·ˈspleɪn','express':'ɪk·ˈspɹɛs','artificial':'ˌɑɹ·tə·ˈfɪ·ʃəl','language':'ˈlæŋ·ɡwɪdʒ','background':'ˈbæk·ɡɹaʊnd','introduce':'ˌɪn·tɹə·ˈdus','photograph':'ˈfoʊ·tə·ɡɹæf','original':'ə·ˈɹɪ·dʒə·nəl','interview':'ˈɪn·tɚ·vju','create':'kɹi·ˈeɪt','records':'ɹɪ·ˈkɔɹdz','shenzhen':'ˌʃɛn·ˈdʒɛn'}
    if word in overrides: return overrides[word]
    phones=[]
    for part in numbers.get(word,word.replace('-',' ')).split():
        phones.extend(dictionary[part][0])
    syllables=[]
    pending=[]
    for sound in phones:
        if not sound[-1].isdigit():
            pending.append(sounds[sound])
            continue
        if syllables and len(pending)>1:
            syllables[-1]+=''.join(pending[:-1])
            pending=pending[-1:]
        vowel={'AH0':'ə','ER0':'ɚ'}.get(sound,sounds[sound[:-1]])
        syllables.append({'1':'ˈ','2':'ˌ','0':''}[sound[-1]]+''.join(pending)+vowel)
        pending=[]
    result='·'.join(syllables)+''.join(pending)
    return result if len(syllables)>1 else result.lstrip('ˈˌ')

rows=json.loads((root/'lessons.js').read_text().split('=',1)[1].strip().rstrip(';'))
base=len(rows)
units=[]
definitions=[]
roles=[]
groups=[]
by_id={}
for block in (root/'units.txt').read_text().strip().split('#')[1:]:
    heading,targets,*sentences=block.strip().splitlines()
    unit=len(units)
    units.append(heading.split(maxsplit=3))
    assert len(sentences)==15 and len(targets.split())==20
    groups.append([])
    definitions.extend(re.fullmatch('([a-z]+)(.+)',item).groups() for item in targets.split())
    for offset,line in enumerate(sentences):
        index=base+unit*15+offset
        if unit<8:
            index=base+(unit*10+offset if offset<10 else 80+unit*5+offset-10)
        groups[unit].append(index)
        sentence,meaning=re.split(r' (?=[一-鿿])',line,maxsplit=1)
        chunks=sentence.split('|')
        labels=[]
        for pos,chunk in enumerate(chunks):
            label={'=':'表语','+':'宾补','~':'间接宾语','@':'状语'}.get(chunk[0],['主语','谓语','宾语'][pos] if pos<3 else '状语')
            if pos==3 and chunks[2].startswith('~'): label='直接宾语'
            labels.extend([label]*len(chunk.split()))
        by_id[index]=(unit,labels,[re.sub(r'[=@+~]','',' '.join(chunks)),meaning])

for index in range(base,base+len(by_id)):
    unit,components,row=by_id[index]
    roles.append(components)
    rows.append(row)

tags={'AUX':'助动词','VERB':'动词','DET':'限定词','PROPN':'专名','PRON':'代词','NOUN':'名词','ADJ':'形容词','ADV':'副词','ADP':'介词','PART':'小品词','SCONJ':'连词','CCONJ':'连词','NUM':'数词','INTJ':'感叹词'}
def role(token):
    if token.dep_=='ROOT': return '谓语' if token.pos_ in ('VERB','AUX') else '中心词'
    if token.head.dep_=='ROOT':
        return {'nsubj':'主语','nsubjpass':'主语','csubj':'主语','dobj':'宾语','dative':'间接宾语','attr':'表语','acomp':'表语','oprd':'宾补','aux':'谓语','auxpass':'谓语','neg':'谓语','prt':'谓语','xcomp':'补足成分','ccomp':'从句','advcl':'状语从句','expl':'引导词','conj':'并列成分','cc':'连接词','prep':'介词短语','advmod':'状语','mark':'连接词'}.get(token.dep_,'修饰成分')
    return role(token.head)

labels=[]
lexicon={}
examples={}
for index,doc in enumerate(nlp.pipe([row[0] for row in rows])):
    parsed=[]
    for pos,match in enumerate(re.finditer(r'\S+',doc.text)):
        word=re.sub('[.,!?;:“”"]','',match.group()).lower()
        if not word: continue
        segment=doc.char_span(match.start(),match.end(),alignment_mode='expand')
        token=next(item for item in segment if not item.is_punct)
        tag=tags.get(token.pos_,'其他')
        if token.lower_ in ('is','am','are','was','were','be','been') and token.dep_ not in ('auxpass','aux'): tag='系动词'
        if word.endswith("n't"): tag='助动词＋否定'
        elif "'" in word and token.pos_=='PRON': tag='代词＋动词'
        if word in ['a','an','the']: tag='冠词'
        if word=='ai': tag='名词'
        if word=='to' and token.pos_=='PART': tag='不定式标记'
        label=roles[index-base][pos] if index>=base else role(token)
        parsed.append([tag,label,token.lemma_.lower()])
        lexicon[word]=pronunciation(word)
        if index>=base:
            for form in (word,token.lemma_.lower()): examples.setdefault((form,by_id[index][0]),(index,tag))
    if index>=base: assert len(parsed)==len(roles[index-base])
    labels.append(parsed)
cards=[]
for offset,(word,meaning) in enumerate(definitions):
    index,tag=examples[word,offset//20]
    if word in 'artificial reliable original private digital accurate traditional modern nervous confident foreign creative electric automatic convenient local'.split(): tag='形容词'
    elif word in 'design measure display connect improve collect reduce invent protect observe recycle record discover exhibit create express imagine introduce explain communicate translate prepare compare check depend question advertise afford donate control avoid interview preserve publish respect'.split(): tag='动词'
    elif offset<160: tag='名词'
    elif word in 'admire search include double calculate divide download upload roll welcome visit hide succeed enter perform remember forget repeat review focus recall feed train adopt'.split(): tag='动词'
    elif word in 'ancient wireless online useful powerful expensive light smart movable wooden practical smooth heavy simple polite grateful international brave clever patient daily healthy'.split(): tag='形容词'
    elif word in 'somebody nobody anybody'.split(): tag='代词'
    elif word in 'million thousand hundred second third fourth'.split(): tag='数词'
    elif word in 'twice abroad already yet ever never easily regularly gently carefully quietly loudly quickly slowly'.split(): tag='副词'
    elif word in ('since','unless'): tag='连词'
    else: tag='名词'
    lexicon[word]=pronunciation(word)
    cards.append([word,meaning,tag,index])
assert len(set(item[0] for item in cards))==len(units)*20
data={'base':base,'units':units,'extra':rows[base:],'cards':cards,'labels':labels,'sounds':lexicon,'license':cmudict.license_string()}
data['groups']=groups
(root/'course.js').write_text('const course = '+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
print(len(cards),len(rows),len(lexicon))
