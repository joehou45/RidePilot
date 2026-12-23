"""Build the self-contained Puzi entry from the shared Three.js rider and scenery assets."""
from pathlib import Path
def read(n):return Path(n).read_text()
def part(s,start,end):return s[s.index(start):s.index(end,s.index(start))]
def driftway():
    # Bundle local V6 model modules in private scopes for offline/file: play.
    def module(name, exports):
        src=read('puzi/driftway/'+name+'.js')
        body='\n'.join(line for line in src.splitlines() if not line.startswith('import ')).replace('export ','')
        return 'const {'+exports+'}=(()=>{\n'+body+'\nreturn {'+exports+'}})()\n'
    return ('const Fleet=(()=>{\n'+
        module('math','sin,cos,PI,hash,min,clamp,unit,sub,add,cross,local')+
        module('fleet','specs,FLIGHT,RECHARGE,PEAK')+
        module('mesh','Mesh,ring,rgb,lerp,mul,face')+
        module('car','body,wheel,cockpit,steering,instrument')+
        module('vehicles','buildVehicle')+module('flight','jets')+
        'return {specs,FLIGHT,RECHARGE,PEAK,buildVehicle,wheel,cockpit,steering,instrument,jets}})()\n')
def race():
    """Driftway GP. All modules share one private scope and one Three.js build."""
    code=''.join(read('puzi/race/'+n+'.js') for n in ('track','sim','look','scenery','cars','fx','audio','main'))
    data='const TRACK_DATA='+read('puzi/race/tracks.json')+',CAR_DATA='+read('puzi/race/cars.json')+'\n'
    return 'const GP=(()=>{\n'+data+code+'\n})()\n'
def pack_city():
    traffic=read('traffic.js')
    study=read('study.js')
    props=part(traffic,'const trafficRoot','for(let i=0;i<9;i++)')+traffic[traffic.index('// Rider'): ]
    noise=part(study,'let sr=','const grit=')+part(study,'function crown','const trees=')
    scene=read('puzi/world.js').replace('/*GRAIN*/',noise).replace('/*COCKPIT*/',props)
    source='const city='+read('docs/puzi/streets.json')+',dem='+read('docs/puzi/terrain.json')+',widthData='+read('docs/puzi/widths.json')+',campuses='+read('docs/puzi/campuses.json')+';'
    code=[read('three.js'),source,read('puzi/network.js'),read('puzi/drive.js'),read('puzi/landmarks.js'),read('puzi/map.js'),scene,read('puzi/people.js'),read('puzi/roadlab.js'),driftway(),read('puzi/driftway/audio.js'),race(),read('puzi/auto.js'),read('puzi/motor.js'),read('puzi/app.js')]
    scripts=''.join('<script>'+s.replace('</script','<\\/script')+'</script>\n' for s in code)
    doc=read('puzi/index.html').replace('/*DRIFT_CSS*/',read('puzi/auto.css')).replace('/*GP_CSS*/',read('puzi/race/fonts.css')+read('puzi/race/ui.css')).replace('<!--GP_UI-->',read('puzi/race/ui.html').rstrip()).replace('<!--DRIFT_UI-->',read('puzi/auto.html').rstrip()).replace('<!--scripts-->',scripts+'<!--'+read('THREE-LICENSE.txt')+'-->')
    Path('docs/puzi/index.html').write_text(doc)
if __name__=='__main__':pack_city()
