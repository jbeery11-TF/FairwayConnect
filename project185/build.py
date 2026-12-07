import sys,os
os.chdir(sys.argv[1] if len(sys.argv)>1 else os.path.dirname(os.path.abspath(__file__)))
h=open('src/1-head.html').read()
h=h.replace("--hero:light-dark(#0a1633,#0a1633)}","--sil:light-dark(#d5dcea,#1c2742);--mus:light-dark(#b4c0d8,#2b3a60);--sec:light-dark(#8db4ff,#2f5fb3)}")
a=open('src/4-app.js').read().replace('<button class="btn" data-act="routine" data-v="run" disabled hidden></button>','')
open('src/4-app.js','w').write(a)
open('src/1-head.html','w').write(h)
js=open('src/2-data.js').read()+'\n'+open('src/3-figure.js').read()+'\n'+a
open('index.html','w').write(h+'<script>\n{\n'+js+'\n}\n</script>\n</body>\n</html>\n')
