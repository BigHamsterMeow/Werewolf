"""單人版：用假的 Claude 自動玩很多局，檢查流程和給 AI 的內容有沒有洩漏。先執行 node tests/fake.mjs。"""
import asyncio,random,os,sys
from playwright.async_api import async_playwright
random.seed(int(sys.argv[2]) if len(sys.argv)>2 else 1);GAMES=int(sys.argv[1]) if len(sys.argv)>1 else 6;OUT='/tmp/solo';os.makedirs(OUT,exist_ok=True)
MOCK="""window.__p=[];window.__fail=0;const sl=ms=>new Promise(r=>setTimeout(r,ms));const f=async(q,o)=>{__p.push(q);if(__fail>0){__fail--;await sl(20);throw{code:'rate_limited'}}const t='我覺得3號剛剛講得很模糊，二號、4號也是，昨晚的結果他也沒有解釋。我自己是好人，先聽後面的人怎麼說，目前比較想投 3 號，1 號我暫時相信。';for(let i=20;i<t.length;i+=20){o.onText?.({text:t.slice(0,i)});await sl(4)}let x=t;if(/發動技能/.test(q)&&Math.random()<.15)x+=/座位號，例如/.test(q)?'\\n【技能】2':'\\n【技能】發動';o.onText?.({text:x});return{text:x,modelApplied:o.model}};f.json=async(q,o)=>{__p.push(q);await sl(10);if(__fail>0){__fail--;throw{code:'rate_limited'}}const m=q.match(/可以選的座位：([^。]*)。/)[1].split('、').map(Number).filter(Boolean);if(Math.random()<.1)return{to:99};return /"heal"/.test(q)&&Math.random()<.5?{heal:true,to:0}:{to:m[Math.floor(Math.random()*m.length)]||0}};window.claude={use:async n=>n==='sample'?f:n==='tts'?{speak:async(t,o)=>{(window.__say=window.__say||[]).push([t,o.voice]);await sl(25);if(Math.random()<.05)throw{code:'busy'}},stop:async()=>{}}:null}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader']);errs=[];shots=set();res={}
    for gi in range(GAMES):
      c=await b.new_context(viewport={'width':390 if gi%2==0 else 360,'height':760 if gi%2==0 else 640},reduced_motion='reduce');g=await c.new_page();g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'ERR_' not in m.text else None);await g.add_init_script(('window.__dev=1;const __v=[{name:"美佳",lang:"zh-TW",voiceURI:"m"}];Object.defineProperty(window,"speechSynthesis",{value:{getVoices:()=>__v,speak:u=>{(window.__say=window.__say||[]).push([u.text,u.pitch]);setTimeout(()=>u.onend?.(),20)},cancel(){}}});window.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};' if gi%2 else '')+MOCK);await g.goto('http://127.0.0.1:8123/solo.html')
      async def shot(n):
        if n in shots:return
        shots.add(n);await g.wait_for_timeout(200);await g.screenshot(path=f'{OUT}/{n}.png');o=await g.evaluate('[scr.scrollWidth,scr.clientWidth]')
        if o[0]>o[1]+1:errs.append(f'{n} 太寬')
      async def C(s,t=700):
        try:await g.click(s,timeout=t);return True
        except Exception:return False
      await shot('home');await g.click('[data-a=new]');await g.fill('#nameI','小明');await shot('form')
      for _ in range([0,3,6,2,9,12][gi%6]):await g.click('[data-a=n][data-d="1"]')
      await g.click('[data-a=lv][data-v=混合]');await g.click('[data-a=create]');await g.wait_for_selector('#seen')
      for step in range(500):
        if gi==1 and step==12:await g.evaluate('window.__fail=3')
        if gi==2 and step==15:await g.reload();await g.wait_for_timeout(300)
        h=await g.evaluate("document.querySelector('.bar h1')?.textContent||''")
        if '結束' in h:break
        if await g.locator('#seen').count():
          r=await g.locator('#hold').bounding_box();await g.mouse.move(r['x']+150,r['y']+r['height']-20);await g.mouse.down();await g.wait_for_timeout(420);await shot('card');await g.mouse.up();await C('[data-a=ready]')
        elif await g.locator('[data-a=resume]').count():await C('[data-a=resume]')
        elif await g.locator('#mine').count():
          await g.fill('#mine','我是好人，我覺得 2 號怪怪的。');await g.evaluate('scr.scrollTop=0');await shot('talk_me');b0=await g.locator('#mine').bounding_box();vh=g.viewport_size['height'];errs+=['打字框不在畫面'] if not b0 or b0['y']<60 or b0['y']+b0['height']>vh else [];await C('[data-a=send]')
        elif await g.locator('[data-a=retry]').count():await shot('err');await C('[data-a=retry]')
        elif '夜' in h:
          if await g.locator('''button:has-text("看過了")''').count():await C('''button:has-text("看過了")''')
          elif await g.locator('[data-v=none]').count():await shot('witch');await C('[data-v=none]');await C('[data-a=nok]:not([disabled])')
          else:
            s=g.locator('.st:not([disabled])');n=await s.count()
            if n:
              await shot('night')
              try:await s.nth(random.randrange(n)).click(timeout=500)
              except Exception:pass
              await C('[data-a=nok]:not([disabled])')
        elif h=='投票' or h=='你出局了':
          s=g.locator('.st:not([disabled])')
          if await s.count():
            if h=='投票':await shot('vote')
            try:await s.first.click(timeout=500)
            except Exception:pass
            await C('[data-a=vote]:not([disabled])' if h=='投票' else '[data-a=shoot]:not([disabled])')
          else:await C('[data-a=noshoot]',200)
        elif await g.locator('[data-a=next]').count():
          if '結果' in h:await shot('tally')
          await C('[data-a=next]')
        else:
          if '發言' in h and await g.locator('[data-a=hush]').count():await shot('talk')
        await g.wait_for_timeout(90)
      else:errs.append(f'第 {gi} 局卡住：{h}');await g.screenshot(path=f'{OUT}/stuck{gi}.png')
      ps=await g.evaluate('__p')
      for q in ps:
        me=q.split('扮演 ')[1].split('。')[0];role=q.split('你的身份是')[1].split('。')[0];pub=q.split('【公開發生過的事】')[0]
        if role not in('狼人','狼王','白狼王','狼美人') and '隊友：' in q:errs.append('隊友外洩 '+role)
        if role!='預言家' and '號' in q.split('你的身份是')[1].split('【公開')[0] and role in('平民','獵人','白癡','騎士'):errs.append('多餘資訊 '+role)
      if gi==0:open(OUT+'/prompt.txt','w').write('\n\n=======\n\n'.join(ps[-3:]))
      if '結束' in h:
        w=await g.inner_text('.wn');res[w]=res.get(w,0)+1;await shot('end');await C('[data-a=menu]');await shot('menu');await C('[data-a=shut]');await C('[data-a=logs]');await shot('logs');await C('[data-a=shut]');await C('[data-a=again]');await g.wait_for_selector('#seen',timeout=3000)
      sd=await g.evaluate('(window.__say||[]).map(x=>x[0])');errs+=[x for x in sd if __import__('re').search(r'\d ?號',x)][:2]
      print(gi,h,step,'呼叫',len(ps),'念',await g.evaluate('(window.__say||[]).length'),flush=True);await c.close()
    print('錯誤',errs[:12],res);await b.close()
asyncio.run(main())
