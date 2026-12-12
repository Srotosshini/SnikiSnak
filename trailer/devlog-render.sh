# renders the weekly update video in 4 parallel parts, then joins them
cd "$(dirname "$0")"
seg() { PAGE=devlog.html PORT=$((5200+$1)) DEBUG=$((9360+$1)) node render.mjs clip $2 clips/dv$1.mp4; }
seg 0 0-22 & seg 1 22-44 & seg 2 44-66 & seg 3 66-85 & wait
printf "file 'dv0.mp4'\nfile 'dv1.mp4'\nfile 'dv2.mp4'\nfile 'dv3.mp4'\n" > clips/dv.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i clips/dv.txt -c copy -movflags +faststart snikisnak-weekly-update.mp4
rm clips/dv*.mp4 clips/dv.txt
echo done
