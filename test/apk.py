"""Verify the exact packaged web view with an isolated Java bridge substitute."""
from playwright.sync_api import sync_playwright,expect
import zipfile,sys
with zipfile.ZipFile(sys.argv[1]) as apk:
    source=apk.read('assets/index.html')
with sync_playwright() as pw:
    page=pw.chromium.launch(executable_path='/usr/bin/chromium').new_page(viewport={'width':375,'height':760})
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/*',lambda r:r.fulfill(body=source,content_type='text/html;charset=utf-8') if r.request.url=='https://app.saver.invalid/' else r.abort())
    page.add_init_script(r'''window.SaverNative={
      device:()=>'{}',crashes:()=>'[]',shared:()=>'שני חלב 3%',
      share:text=>window.preview=text,
      eval(id,n,script) {
        const result={name:'חלב 3%',code:'1',barcode:'111',price:id==='ramilevy'?7:8,unit:'1 ליטר',method:'BY_UNIT',inStock:true};
        const response=script.startsWith('location.origin')?
          (id==='ramilevy'?'https://www.rami-levy.co.il\n/he':'https://www.shufersal.co.il\n/online/')+'\ncomplete':
          JSON.stringify({ok:true,value:[result]});
        queueMicrotask(()=>window.__saver(n,response));
      }
    }''')
    page.goto('https://app.saver.invalid/')
    expect(page.locator('#splash')).to_have_count(0)
    expect(page.locator('textarea')).to_have_value('שני חלב 3%')
    page.locator('.act1').click()
    expect(page.locator('.dock .go')).to_be_enabled()
    page.locator('.shareList').click()
    page.locator('.flow .go').click()
    assert '16.00' in page.evaluate('preview')
    page.keyboard.press('Escape')
    page.locator('.dock .go').click()
    expect(page.locator('.offer').first).to_contain_text('14.00')
    expect(page.locator('.offer').first).to_contain_text('פתיחת אתר הרשת')
    assert not errors,errors
    print('Packaged asset with simulated native bridge OK')
