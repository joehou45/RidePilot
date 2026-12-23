from pathlib import Path
def read(n):return Path(n).read_text()
data='const O='+read('osm.json')+',D='+read('dem.json')+';'
Path('data.js').write_text(data)
html=read('index.html')
for f in ['three.js','data.js','game.js','traffic.js','study.js']:
 html=html.replace('<script src="'+f+'"></script>','<script>'+read(f).replace('</script','<\\/script')+'</script>')
Path('RidePilot.html').write_text(html.replace('</html>','<!--'+read('THREE-LICENSE.txt')+'--></html>'))

Path('docs').mkdir(exist_ok=True)
Path('docs/index.html').write_bytes(Path('RidePilot.html').read_bytes())

from puzi.pack import pack_city
pack_city()
