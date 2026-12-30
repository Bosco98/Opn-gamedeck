"""Test the built SDK in Chromium. Start the console dev server on port 5174."""
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright


def exercise(browser, permission_api):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    page.goto("http://localhost:5174/")
    bundle = Path(__file__).resolve().parents[2] / "sdk/dist/index.js"
    page.evaluate("""async ([url, gated]) => {
      const {motionProfile} = await import(url);
      document.body.replaceChildren();
      window.packets=[];window.practice=[];
      window.cleanup=motionProfile.render(document.body,{
        emit:(event,data)=>{if(event==="motion")packets.push(data);if(event==="practice")practice.push(data.skip)},
        onMessage:fn=>{window.labels=fn}
      });
      labels("motion:labels",{holdAim:true,playing:true});
      for(const api of [DeviceMotionEvent,DeviceOrientationEvent]){
        if(gated) api.requestPermission=async()=>"granted";
        else delete api.requestPermission;
      }
      window.aim=(alpha,beta,gamma=0)=>dispatchEvent(Object.assign(new Event("deviceorientation"),{alpha,beta,gamma}));
      window.pulses=[];
      navigator.vibrate=ms=>pulses.push(ms);
      window.flick=alpha=>dispatchEvent(Object.assign(new Event("devicemotion"),{rotationRate:{alpha,beta:0,gamma:0}}));
      window.hits=()=>packets.filter(p=>p.swing>0);
    }""", ["/@fs" + str(bundle), permission_api])
    page.locator(".oc-enable").tap()
    grip = 53 if permission_api else 90
    def aim(yaw, pitch=0, roll=0):
        page.evaluate(f"aim({(3-yaw)%360},{grip+pitch},{roll})")
    set_point=page.locator(".oc-set")
    aim(0)
    set_point.tap()
    set_point.tap()
    assert "farther left" in page.locator("[role=status]").inner_text()
    aim(-20)
    set_point.tap()
    aim(0, 12)
    set_point.tap()
    aim(0)
    set_point.tap()
    assert page.evaluate("packets.at(-1).x===0")
    page.wait_for_timeout(250)
    aim(10,6)
    page.evaluate("flick(280)")
    page.wait_for_timeout(95)
    assert page.evaluate("hits().length===0 && packets.at(-1).x>.25 && packets.at(-1).x<.4 && packets.at(-1).y<-.25")
    page.locator(".oc-flick").tap()
    page.wait_for_timeout(250)
    aim(10,6)
    page.wait_for_timeout(80)
    aim(24)
    page.evaluate("flick(0);flick(220);flick(235)")
    page.wait_for_timeout(110)
    assert page.evaluate("hits().length===1 && hits()[0].swing>.7 && hits()[0].x>.25 && hits()[0].x<.4")
    page.evaluate("labels('motion:labels',{steering:true,pitch:false,flick:false,playing:true})")
    page.wait_for_timeout(300)
    aim(20)
    page.wait_for_timeout(60)
    assert page.evaluate("Math.abs(packets.at(-1).x)<.02")
    page.evaluate("aim(3,45,30);flick(0);flick(290)")
    page.wait_for_timeout(80)
    assert page.evaluate("packets.at(-1).x>.25 && packets.at(-1).y===0 && hits().length===1")
    page.evaluate("labels('motion:labels',{playing:true,shot:true,release:true}); pulses.length=0")
    page.locator("[data-key=a]").hover()
    page.mouse.down()
    assert page.evaluate("!pulses.length")
    page.mouse.up()
    assert page.evaluate("pulses.length===1")
    page.evaluate("labels('motion:impact',{})")
    assert page.locator(".oc-motion.feedback").count()==1
    # Start each sport from the instructions panel. Drive the real profile
    # with a short trajectory in the calibrated coordinate frame.
    for axis in ["vertical", "horizontal"]:
        page.evaluate("labels('motion:labels',{playing:false,a:'Play'})")
        page.evaluate("""axis=>{packets.length=0;
          labels('motion:labels',{playing:true,stroke:axis,holdAim:true,flick:true,a:'Shoot'});
        }""",axis)
        aim(0)
        page.wait_for_timeout(200)
        aim(0)
        page.locator("[data-key=a]").hover()
        page.mouse.down()
        assert page.evaluate("packets.at(-1).locked")
        for offset in [2, 4, 6, 8]:
            page.wait_for_timeout(14)
            aim(offset if axis=="vertical" else 0,offset if axis=="horizontal" else 0)
        page.mouse.up()
        assert page.evaluate("hits().length===0")
        aim(0)
        page.wait_for_timeout(250)
        aim(0)
        page.mouse.down()
        page.evaluate("""async ([grip,vertical])=>{
          for(const offset of [2.5,5,7.5,10,5,0,5,10]){
            await new Promise(resolve=>setTimeout(resolve,16));
            aim(vertical?3:3-offset,vertical?grip+offset:grip);
          }
        }""",[grip,axis=="vertical"])
        page.mouse.up()
        assert page.evaluate("hits().length===1 && Math.abs(hits()[0].x)<.05 && Math.abs(hits()[0].y)<.05")
        page.wait_for_timeout(300)
        page.evaluate("flick(0);flick(260)")
        page.wait_for_timeout(80)
        assert page.evaluate("hits().length===1")
    # Downward travel arms a bowl. Only the upward sweep releases it.
    # The same sideways motion must work in either direction for a paddle.
    def stroke(kind, path):
        page.evaluate("""kind=>{
          labels("motion:labels",{playing:false,a:"Play"});
          labels("motion:labels",{playing:true,stroke:kind,holdAim:true,flick:true,a:"Hit"});
          packets.length=0;
        }""", kind)
        aim(0)
        page.wait_for_timeout(230)
        aim(0)
        page.locator("[data-key=a]").hover()
        page.mouse.down()
        page.evaluate("""async ([grip,path])=>{
          for(const [yaw,pitch,roll] of path){
            await new Promise(resolve=>setTimeout(resolve,16));
            aim(3-yaw,grip+pitch,roll);
          }
        }""", [grip,path])
        page.mouse.up()
        return page.evaluate("hits()")
    assert not stroke("underarm", [[0,p,0] for p in [0,3,6,9,12]])
    assert not stroke("underarm", [[0,p,0] for p in [0,-3,-6,-9,-12]])
    bowl = stroke("underarm", [[0,p,0] for p in [0,-3,-6,-9,-6,-3,0,3,0,-6,0]])
    assert len(bowl)==1 and abs(bowl[0]["spin"])<.01
    if grip==53:
        curl = stroke("underarm", [[0,p,r] for p,r in [(0,0),(-4,0),(-9,0),(-6,6),(-3,12),(0,18)]])
        assert len(curl)==1 and curl[0]["spin"]>.15
    assert not stroke("paddle", [[0,p,0] for p in [0,3,6,9,12]])
    for side in [-1,1]:
        hit=stroke("paddle",[[side*x,side*x*.5,0] for x in [0,3,6,9,6,3,0]])
        assert len(hit)==1 and hit[0]["sweep"]==side and hit[0]["spin"]*side>.25
    # Table tennis and bowling share the same lateral calibration. Reverse the simulated
    # sensor sign on the second device. Both must play identically.
    page.evaluate("""sign=>{
        window.slide=(direction,rotation=0)=>{
          for(const a of [0,0,3,3,3,3,3,3,3,3,-3,-3,-3,-3,-3,-3,-3,-3,0,0,0,0,0,0]){
            const e=new Event('devicemotion');
            window.sampleTime=(window.sampleTime||0)+16;
            Object.defineProperty(e,'timeStamp',{value:sampleTime});
            dispatchEvent(Object.assign(e,{acceleration:{x:sign*direction*a,y:0,z:0},
              rotationRate:{alpha:rotation,beta:0,gamma:0}}));
          }
        };
        labels("motion:labels",{playing:true,stroke:"paddle",lateral:true,
          flick:true,holdAim:true,pitch:false,a:"Return",b:"Corner"});
        packets.length=0;
    }""", 1 if permission_api else -1)
    assert "right" in page.locator("[role=status]").inner_text()
    page.wait_for_timeout(210)
    page.evaluate("slide(1)")
    assert set_point.inner_text()=="Finish setup"
    aim(0)
    set_point.tap()
    page.wait_for_timeout(210)
    aim(15)
    page.evaluate("slide(1,200);slide(.1)")
    page.wait_for_timeout(40)
    assert page.evaluate("packets.at(-1).x===0")
    page.evaluate("slide(1)")
    page.wait_for_timeout(40)
    pos=page.evaluate("packets.at(-1).x")
    assert .16<pos<.33,pos
    aim(0)
    page.evaluate("slide(0);slide(0)")
    page.wait_for_timeout(60)
    assert page.evaluate("packets.at(-1).x")==pos
    page.locator("[data-key=a]").hover()
    page.mouse.down()
    page.evaluate("slide(-1)")
    page.evaluate("""async grip=>{
        for(const yaw of [0,3,6,9]){
            await new Promise(resolve=>setTimeout(resolve,16));
            aim(3-yaw,grip,0);
        }
    }""",grip)
    page.mouse.up()
    assert page.evaluate("hits().length===1 && hits()[0].sweep===1")
    assert page.evaluate("hits()[0].x")==pos
    page.wait_for_timeout(340)
    page.evaluate("slide(-1)")
    page.wait_for_timeout(40)
    assert page.evaluate("Math.abs(packets.at(-1).x)<.01")
    page.evaluate("slide(1)")
    page.wait_for_timeout(40)
    page.locator(".oc-center").tap()
    page.wait_for_timeout(40)
    assert page.evaluate("packets.at(-1).x===0")
    # Change sports without a second calibration. A sideways move sets the
    # approach, then the dip and lift deliver the ball from that same spot.
    page.evaluate("""()=>{
      labels("motion:labels",{playing:false,a:"Play"});
      labels("motion:labels",{playing:true,stroke:"underarm",lateral:true,
          flick:true,holdAim:true,pitch:false,a:"Roll",b:""});
      packets.length=0;
    }""")
    assert not set_point.is_visible()
    assert "line up" in page.locator(".oc-help").inner_text()
    page.wait_for_timeout(220)
    aim(0)
    page.evaluate("slide(-1)")
    page.wait_for_timeout(45)
    line=page.evaluate("packets.at(-1).x")
    assert line < -.15 and page.evaluate("hits().length===0")
    page.locator("[data-key=a]").hover()
    page.mouse.down()
    page.evaluate("slide(1)")
    page.evaluate("""async grip=>{
      for(const pitch of [0,-3,-6,-9,-6,-3,0,3]){
        await new Promise(resolve=>setTimeout(resolve,16));
        aim(3,grip+pitch,0);
      }
    }""",grip)
    page.mouse.up()
    assert page.evaluate("hits().length===1 && Math.abs(hits()[0].spin)<.01")
    assert page.evaluate("hits()[0].x")==line
    # A basketball lift and an archery pull use the same grip, including on
    # browsers that reverse the sign of linear acceleration.
    page.evaluate("labels('motion:labels',{playing:false,practice:true,lateral:true,pose:true})")
    page.locator(".oc-drill").tap()
    page.evaluate("""()=>{
      labels("motion:labels",{playing:true,practicing:true,lateral:true,pose:true,flick:false});
      labels("motion:coach",{cue:"Lift the phone"});
      window.linear=(beta,sign,up,forward)=>{
        const r=beta*Math.PI/180;
        dispatchEvent(Object.assign(new Event("devicemotion"),{acceleration:{
          x:0,y:sign*(up*Math.sin(r)+forward*Math.cos(r)),
          z:sign*(up*Math.cos(r)-forward*Math.sin(r))}}));
      };
    }""")
    assert page.locator(".oc-help").inner_text()=="Lift the phone"
    sign=1 if permission_api else -1
    aim(0)
    page.wait_for_timeout(50)
    page.evaluate(f"linear({grip},{sign},3,0)")
    page.wait_for_timeout(40)
    assert page.evaluate("Math.abs(packets.at(-1).pose.up-3)<.01")
    page.locator(".oc-drill").tap()
    assert page.evaluate("practice.join()")=="false,true"
    page.evaluate("labels('motion:labels',{playing:true,pose:true,flick:false})")
    aim(0)
    page.wait_for_timeout(50)
    page.evaluate(f"linear({grip},{sign},0,-4)")
    page.wait_for_timeout(40)
    assert page.evaluate("Math.abs(packets.at(-1).pose.forward+4)<.01")
    aim(9,12)
    page.wait_for_timeout(50)
    assert page.evaluate("packets.at(-1).pose.pitch < -10 && packets.at(-1).pose.yaw > 7")
    page.evaluate("labels('motion:labels',{playing:true,stroke:'underarm',lateral:true,flick:true})")
    page.locator(".oc-enable").tap()
    page.locator(".oc-enable").tap()
    aim(0)
    assert set_point.inner_text()=="Use thumb instead"
    set_point.tap()
    stick=page.locator(".oc-stick").bounding_box()
    page.mouse.click(stick["x"]+.75*stick["width"],stick["y"]+.5*stick["height"])
    page.wait_for_timeout(40)
    assert page.evaluate("packets.at(-1).x>.5")
    page.evaluate("labels('motion:labels',{playing:true,steering:true,pitch:false,pedal:true,flick:false})")
    # Switching from a slide-only calibration to a pointing sport requires
    # the original screen calibration.
    assert set_point.inner_text()=="Set center"
    set_point.tap()
    aim(-20)
    set_point.tap()
    aim(0,12)
    set_point.tap()
    aim(0)
    set_point.tap()
    page.wait_for_timeout(220)
    for pitch in [6,-6,6,-6]:
        aim(0,pitch)
        page.wait_for_timeout(45)
        assert page.evaluate("p=>packets.at(-1).pedal*p<0 && Math.abs(packets.at(-1).x)<.03",pitch)
    page.locator(".oc-center").tap()
    assert set_point.is_visible()
    page.locator(".oc-enable").tap()
    page.evaluate("DeviceMotionEvent.requestPermission=async()=>'denied'")
    page.locator(".oc-enable").tap()
    assert "denied" in page.locator("[role=status]").inner_text()
    page.evaluate("cleanup()")
    page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for gated in [True, False]:
        exercise(browser, gated)
    print("Motion checks passed with and without permission prompts.")
    browser.close()
