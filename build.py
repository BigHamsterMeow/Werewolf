import ast
p=ast.literal_eval(open('build.parts.py').read());a=open('app.part.js').read()
sl=p['sl'].replace("""['new','join','guide'].includes(from)?from:'resume'""","""['new','join','guide'].includes(from)?from:'resume'""")
for k,v in(('/*ART*/',p['art']),('/*ROLES*/',p['roles']),('/*ICON*/',p['I']),('/*SLIDE*/',sl),('/*MOON*/',p['moon'])):
    assert a.count(k)==1,k;a=a.replace(k,v)
# index.html 給正式網址（有 config.js）；solo.html 給 Claude 裡的頁面，沒有連線設定，其他人都是 AI。畫面和程式是同一套
import re
e=open('engine.js').read();names=re.findall(r'^export (?:async )?(?:const|function) (\w+)',e,re.M)
eng='const ENG=(()=>{\n'+re.sub(r'^export ','',e,flags=re.M)+'\nreturn {'+','.join(names)+'}})();\n'
imp="import { preset, badCfg, badName, side, RULES } from './engine.js';"
assert imp in a
a=a.replace(imp,'const {preset,badCfg,badName,side,RULES}=ENG;').replace('/*SOLO*/',open('solo.part.js').read())
css=p['css']+open('solo.css').read()
body=p['body'].replace('</head>\n','').replace('<div id="toast"','<div id="snd" hidden></div>\n<div id="toast"')
def page(head,pre):return head+css+'\n</style>\n</head>\n'+body+'\n'+pre+'<script type="module">\n'+eng+a+'</script>\n</body>\n</html>\n'
icon='<title>狼人殺</title>\n<link rel="icon" type="image/png" href="assets/icon-48.png"><link rel="apple-touch-icon" href="assets/icon-180.png"><link rel="manifest" href="manifest.webmanifest">'
open('index.html','w').write(page(p['head'].replace('<title>狼人殺</title>',icon),'<script src="config.js"></script>\n'))
h=p['head'].replace('<title>狼人殺</title>','<title>狼人殺</title>\n<meta name="claude:search" content="狼人殺遊戲。建立房間後由 AI 玩家補位，抽身份、夜晚行動、打字發言、聽 AI 講話、投票，玩到狼人或好人獲勝。暗黑風格的手機畫面，按住身份牌才會翻開。也叫 Werewolf、Mafia。">')
open('solo.html','w').write(page(h,''))
