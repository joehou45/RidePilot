"""Build the self-contained Puzi entry from the shared Three.js rider and scenery assets."""
from pathlib import Path
def read(n):return Path(n).read_text()
def part(s,start,end):return s[s.index(start):s.index(end,s.index(start))]
def race():
    """Driftway GP. All modules share one private scope and one Three.js build."""
    code=''.join(read('puzi/race/'+n+'.js') for n in ('track','sim','look','town','scenery','cars','fx','audio','main'))
    data='const TRACK_DATA='+read('puzi/race/tracks.json')+',CAR_DATA='+read('puzi/race/cars.json')+'\n'
    return 'const GP=(()=>{\n'+data+code+'\n})()\n'
def pack_city():
    traffic=read('traffic.js')
    study=read('study.js')
    props=part(traffic,'const trafficRoot','for(let i=0;i<9;i++)')+traffic[traffic.index('// Rider'): ]
    noise=part(study,'let sr=','const grit=')+part(study,'function crown','const trees=')
    scene=read('puzi/world.js').replace('/*GRAIN*/',noise).replace('/*COCKPIT*/',props)
    source='const city='+read('docs/puzi/streets.json')+',dem='+read('docs/puzi/terrain.json')+',widthData='+read('docs/puzi/widths.json')+',campuses='+read('docs/puzi/campuses.json')+';'
    code=[read('three.js'),source,read('puzi/network.js'),read('puzi/drive.js'),read('puzi/landmarks.js'),read('puzi/map.js'),scene,read('puzi/people.js'),read('puzi/roadlab.js'),race(),read('puzi/app.js')]
    scripts=''.join('<script>'+s.replace('</script','<\\/script')+'</script>\n' for s in code)
    doc=read('puzi/index.html').replace('/*DRIFT_CSS*/',read('puzi/entry.css')).replace('/*GP_CSS*/',read('puzi/race/fonts.css')+read('puzi/race/ui.css')).replace('<!--GP_UI-->',read('puzi/race/ui.html').rstrip()).replace('<!--scripts-->',scripts+'<!--'+read('THREE-LICENSE.txt')+'-->')
    Path('docs/puzi/index.html').write_text(doc)
if __name__=='__main__':pack_city()
