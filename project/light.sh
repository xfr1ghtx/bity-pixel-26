#!/bin/sh
# makes light/ (1920x1080, 30 fps) out of clips/: sh light.sh
cd "$(dirname "$0")/.." && mkdir -p light
one() { n=$(basename "$1" .mp4); case $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$1") in 28*) k=8;; 29.5*) k=9.5;; 23*) k=3;; *) k=0;; esac
ffmpeg -y -v error -hwaccel auto -i "$1" -vf "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" -c:v libx264 -preset fast -refs 2 -bf 1 -crf 18 -maxrate 12M -bufsize 12M -profile:v high -level 4.0 -g 60 -force_key_frames $k -colorspace bt709 -color_primaries bt709 -color_trc bt709 -threads 3 -movflags +faststart -an "light/$n.part.mp4" && mv "light/$n.part.mp4" "light/$n.mp4"; }
if [ -n "$1" ]; then one "$1"; else ls clips/*.mp4 | xargs -P 4 -n 1 sh project/light.sh; fi
