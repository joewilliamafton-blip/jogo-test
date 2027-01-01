cd /tmp/claude-0/s/292046133791/scratchpad/t3
ffmpeg -v error -y -f concat -safe 0 -i hd/l.txt -i som/final.wav -map 0:v -map 1:a -c:v libx264 -preset medium -crf 21 -maxrate 3000k -bufsize 6000k -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart -metadata title="ISLAND SURVIVAL 3D - Trailer 3" q/trailer3.mp4 > log/enc.txt 2>&1
echo PRONTO >> log/enc.txt
