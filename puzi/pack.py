"""Build the self-contained Puzi entry from the shared Three.js rider and scenery assets."""
from pathlib import Path
def read(n):return Path(n).read_text()
def part(s,start,end):return s[s.index(start):s.index(end,s.index(start))]
def pack_city():
    traffic=read('traffic.js')
    study=read('study.js')
    props=part(traffic,'const trafficRoot','for(let i=0;i<9;i++)')+traffic[traffic.index('// Rider'): ]
    noise=part(study,'let sr=','const grit=')+part(study,'function crown','const trees=')
    scene=read('puzi/world.js').replace('/*GRAIN*/',noise).replace('/*COCKPIT*/',props)
    source='const city='+read('docs/puzi/streets.json')+',dem='+read('docs/puzi/terrain.json')+',widthData='+read('docs/puzi/widths.json')+',campuses='+read('docs/puzi/campuses.json')+';'
    code=[read('three.js'),source,read('puzi/network.js'),read('puzi/drive.js'),read('puzi/landmarks.js'),read('puzi/map.js'),scene,read('puzi/people.js'),read('puzi/roadlab.js'),read('puzi/app.js')]
    scripts=''.join('<script>'+s.replace('</script','<\\/script')+'</script>\n' for s in code)
    doc=read('puzi/index.html').replace('<!--scripts-->',scripts+'<!--'+read('THREE-LICENSE.txt')+'-->')
    Path('docs/puzi/index.html').write_text(doc)
if __name__=='__main__':pack_city()
