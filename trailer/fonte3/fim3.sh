cd /tmp/claude-0/s/292046133791/scratchpad/t3; export NODE_PATH=/opt/node22/lib/node_modules; mkdir -p hd som
until grep -q LOTE_FIM log/lote.txt && grep -q FAROL_FIM log/farol.txt; do sleep 3; done; rm -f hd/*.mkv
seq 0 215 4295 | awk '{b=$1+215; if(b>4296)b=4296; print $1, b}' | xargs -P 4 -L 1 python3 -W ignore trio.py > log/render.txt 2>&1
ls hd/*.mkv | sort | sed "s#^#file '$PWD/#; s#\$#'#" > hd/l.txt
until grep -q SOM_FIM log/mix.txt; do sleep 2; done
ffmpeg -v error -y -f concat -safe 0 -i hd/l.txt -i som/final.wav -map 0:v -map 1:a -c:v libx264 -preset medium -crf 21 -maxrate 3000k -bufsize 6000k -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart -metadata title="ISLAND SURVIVAL 3D - Trailer 3" q/trailer3.mp4 > log/enc.txt 2>&1
echo PRONTO >> log/enc.txt
