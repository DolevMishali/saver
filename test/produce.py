from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import sys
source = Path(sys.argv[1]).resolve()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium')
 a=b.new_page(viewport={'width':390,'height':840},device_scale_factor=2)
 a.set_default_timeout(5000)
 a.route('**/*',lambda r:r.fulfill(body=source.read_bytes(),content_type='text/html;charset=utf-8'))
 a.goto('https://demo.invalid/')
 def click(t): a.locator('.panel').get_by_text(t,exact=True).first.click()
 def add(t):
  a.locator('.add textarea').fill(t)
  a.locator('.act1').click()
  expect(a.locator('.dock .go')).to_be_enabled()
 errors=[]
 a.on('pageerror',lambda err:errors.append(str(err)))
 a.evaluate("""()=>{
   window.calls=[]; window.mode='error';
   const banana={name:'בננה',code:'1',price:10.9,produce:true,method:'BY_WEIGHT',inStock:true};
   const dairy=[{name:'דניאלה תות בננה 88 גרם',code:'d',method:'BY_UNIT',price:3.8,inStock:true},
     {name:'מעדן גמדים תות בננה 8*100 מ"ל',code:'g',method:'BY_UNIT',price:18,inStock:true}];
   const cucumber={...banana,name:'מלפפון',code:'2'};
   Sal.chains.shufersal.search=async q=>q==='מלפפון'?[cucumber]:[banana];
   Sal.chains.ramilevy.search=async q=>{
     calls.push(q);
     if(mode==='error') throw new Error('אין תשובה מהאתר');
     if(q==='מלפפון') return [cucumber];
     if(mode==='dairy') return dairy;
     if(mode==='mixed') return q==='בננות'?dairy:[...dairy,banana];
     if(mode==='snack') return [{...banana,name:'בננה מיובשת',produce:false,method:'BY_UNIT'}];
     if(mode==='empty'||q==='בננות') return [];
     return [{...banana,price:mode==='missing'?null:8.9,inStock:mode!=='stock',method:mode==='weigh'?'BY_PACKAGE':'BY_WEIGHT'}];
   }
 }""")
 add('בננות')
 lines=a.locator('.storeLine')
 rami=lines.filter(has_text='רמי לוי')
 expect(lines.filter(has_text='שופרסל')).to_contain_text('10.90')
 expect(rami).to_contain_text('החיפוש נכשל')
 a.screenshot(path=source.parent/'Banana.png')
 click('השוואת מחירים')
 expect(a.locator('.offer').last).to_contain_text('החיפוש נכשל')
 expect(a.locator('.flow')).not_to_contain_text('0 מתוך 1')
 a.wait_for_timeout(350)
 a.screenshot(path=source.parent/'CompareBanana.png')
 a.evaluate("window.mode='ok'")
 click('לנסות שוב ברמי לוי')
 expect(rami).to_contain_text('8.90')
 assert a.evaluate('calls')==['בננות','בננות','בננה']
 rami.click()
 expect(a.locator('.source')).to_have_text('רמי לוי')
 a.locator('.main').click()
 a.screenshot(path=source.parent/'FoundBanana.png')
 for mode,reason in [('snack','לא נמצאה התאמה'),('empty','לא נמצאה התאמה'),('missing','הרשת לא החזירה מחיר'),('stock','לא זמין בסניף'),('weigh','הסכום ייקבע בשקילה')]:
  click('ניקוי הרשימה')
  a.evaluate('m=>window.mode=m',mode)
  add('בננות')
  expect(rami).to_contain_text(reason)
  click('השוואת מחירים')
  expect(a.locator('.offer').last).to_contain_text(reason)
  click('חזרה לרשימה')
 click('ניקוי הרשימה')
 a.evaluate("window.mode='mixed'")
 add('בננות')
 expect(rami).to_contain_text('10.90')
 expect(a.locator('.row')).not_to_contain_text('דניאלה')
 click('ניקוי הרשימה')
 a.evaluate("window.mode='dairy'")
 add('בננות, מלפפון')
 expect(rami.filter(has_text='לא נמצאה התאמה לתוצרת טרייה')).to_have_count(1)
 click('השוואת מחירים')
 expect(a.locator('.offer').last).to_contain_text('בננות · לא נמצאה התאמה לתוצרת טרייה')
 click('בדיקת הסל ברמי לוי')
 expect(a.locator('.panel')).to_contain_text('לא נמצאה התאמה בחיפוש ברמי לוי')
 expect(a.locator('.panel')).not_to_contain_text('דניאלה')
 expect(a.locator('.panel')).not_to_contain_text('גמדים')
 expect(a.get_by_text('אישור',exact=True)).to_have_count(0)
 a.wait_for_timeout(350)
 a.screenshot(path=source.parent/'ReviewBanana.png')
 assert not errors,errors
 print('Banana scenarios OK')
