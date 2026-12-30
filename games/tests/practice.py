"""Run with games dev server on 5176. Replay phone inputs against the actual game loop.
Mock transport and step the frame clock at fixed intervals. Skip GPU draws between samples.
"""
import shutil
from playwright.sync_api import sync_playwright

BRIDGE = """
export function connect({onInput}) {
  window.emit=(event,data)=>onInput(0,event,data);
  return {send:(i,type,data)=>{if(type==="motion:labels")window.labels=data},vibrate(){}};
}
"""
CLOCK = """
let clock = 0;
performance.now = () => clock;
window.requestAnimationFrame = fn => {window.frame = fn};
window.advance = (ms=16.667) => frame(clock+=ms);
"""
REPLAY = """
([id,hz,auto])=>{
  const $=s=>document.querySelector(s);
  const assert=(condition,msg)=>{if(!condition)throw Error(id+' '+msg+' '+$('#coach').innerText+' '+$('#hint').textContent)};
  const button=down=>emit(down?'buttonDown':'buttonUp',{button:'a'});
  let seq=0;
  function move(seconds, pose={},x=0,y=0){
    for(let n=0;n<Math.round(seconds*hz);n++){
      emit('motion',{x,y,pose:{yaw:0,pitch:0,roll:0,side:0,up:0,forward:0,...pose,seq:++seq}});
      advance(1000/hz);
    }
  }
  assert(labels.practice,'missing practice');
  if(auto) $('#start').click();
  else emit('practice',{skip:false});
  move(.5);
  assert(labels.practicing && !$('#coach').hidden,'did not start');
  assert($('#progress').textContent.includes('1 OF'),'false trigger');
  switch(id){
    case 'archery':
      button(true);move(.1);move(.2,{forward:-4});move(.2,{forward:4});button(false);break;
    case 'basketball':
      move(.15,{},.3);move(.2);button(true);move(.1);move(.15,{up:3});move(.1,{pitch:15});break;
    case 'canoe':
      for(const roll of [-14,14]){
        move(.1,{roll,pitch:13});move(.15,{roll,pitch:13,forward:-3});move(.4);
      }break;
    case 'flight':
      move(.3,{roll:17},.6);move(.3,{pitch:12},0,.55);move(.3,{pitch:-12},0,-.55);break;
    case 'golf':
      button(true);move(.1);move(.2,{pitch:-18});move(.1,{pitch:-6});move(.1,{pitch:4});break;
    case 'disc':
      button(true);move(.1);move(.2,{yaw:-15});
      for(const yaw of [-9,-3,3])move(1/hz,{yaw});break;
    case 'fencing':
      move(.1,{forward:2});move(.5);move(.15,{yaw:-15});move(1,{yaw:-15});
      button(true);move(.1,{yaw:-15,forward:3});break;
    case 'cycling':
      for(const pitch of [9,-9,9,-9,9,-9])move(.266,{pitch});
      move(1.1);break;
    case 'powerboat':
      move(1,{pitch:18},0,.8);move(.6,{pitch:18,roll:22},.8,.8);move(.6,{pitch:-18},0,-.8);break;
    case 'wakeboard':
      move(1,{roll:24},.85);move(.2,{pitch:12});move(.1,{up:3});move(2);break;
  }
  button(false);move(.05);
  assert($('#progress').textContent==='READY','incomplete');
  assert(!localStorage.getItem('breakwater.records.v1'),'saved practice as score');
  button(true);button(false);move(.2);
  assert(labels.playing && $('#coach').hidden && !labels.practicing,'did not reset');
  emit('buttonDown',{button:'y'});
  if(!auto){
    const selected=$('#grid .chosen');
    selected.click();$('#start').click();move(.2);
    assert(!labels.practicing,'practice repeated automatically');
    emit('buttonDown',{button:'y'});
    selected.click();emit('practice',{skip:false});move(.2);
    emit('practice',{skip:true});move(.2);
    assert(!labels.practicing && labels.playing,'skip failed');
    emit('buttonDown',{button:'y'});
  }
}
"""

def main(route):
    response = route.fetch()
    source = response.text().replace('renderer.render(scene, camera);','if(window.draw) renderer.render(scene, camera);')
    route.fulfill(response=response, body=source)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    failures=[]
    for rate in [60,30]:
        page=browser.new_page(viewport={'width':960,'height':540})
        page.on('pageerror',lambda e: failures.append(str(e)))
        page.add_init_script(CLOCK)
        page.route('**/runtime.js*',lambda route:route.fulfill(body=BRIDGE,content_type='application/javascript'))
        page.route('**/breakwater/main.js*',main)
        page.goto('http://localhost:5176/breakwater/')
        for index,sport in enumerate(['archery','basketball','canoe','flight',None,'golf','powerboat','fencing',None,'disc','cycling','wakeboard']):
            if not sport:
                continue
            page.locator('#grid button').nth(index).evaluate('el=>el.click()')
            try:
                page.evaluate(REPLAY,[sport,rate,rate==60])
                print(rate,sport,'OK',flush=True)
            except Exception as error:
                failures.append(str(error))
                print(str(error)[:250],flush=True)
                page.evaluate("emit('buttonDown',{button:'y'})")
        page.close()
    assert not failures, failures
