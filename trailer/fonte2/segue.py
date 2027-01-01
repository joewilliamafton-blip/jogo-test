# Segue as linhas do relógio quadro a quadro (homografia) para o marca-texto acompanhar a tela
import cv2, json, os, sys, numpy as np
S='/tmp/claude-0/s/292046133791/scratchpad/t2/'
def faz(id, ref, quads):
    p=f'{S}f/{id}/'; h=sorted(int(f[:4]) for f in os.listdir(p) if f.endswith('.jpg')); le=lambda k: cv2.cvtColor(cv2.imread(f'{p}{k:04d}.jpg'),cv2.COLOR_BGR2GRAY); sf=cv2.SIFT_create(4000); m=cv2.BFMatcher()
    R=le(ref); kr,dr=sf.detectAndCompute(R,None); o={}
    for k in h:
        a=le(k); ka,da=sf.detectAndCompute(a,None); g=[x for x,y in m.knnMatch(dr,da,k=2) if x.distance<.72*y.distance]
        A=np.float32([kr[x.queryIdx].pt for x in g]); B=np.float32([ka[x.trainIdx].pt for x in g]); H,ok=cv2.findHomography(A,B,cv2.RANSAC,3.0)
        o[k]={n:cv2.perspectiveTransform(np.float32([q]),H)[0].round(1).tolist() for n,q in quads.items()}; 
        if k%10==0: print(id,k,len(g),int(ok.sum()),{n:[round(float(np.mean([p[j] for p in q]))) for j in (0,1)] for n,q in o[k].items()})
    return o
r={}
r['agora-vitais']=faz('agora-vitais',25,{'vida':[[372,218],[1556,214],[1560,312],[368,322]],'agua':[[362,348],[1570,342],[1576,444],[358,456]],'comida':[[352,476],[1588,470],[1594,574],[348,590]]})
json.dump(r,open(S+'segue.json','w'))
