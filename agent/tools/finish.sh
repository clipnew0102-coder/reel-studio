#!/bin/bash
# Compress the full render for upload and verify it. usage: finish.sh IN.mp4 OUT.mp4
set -e
ffmpeg -y -loglevel error -i "$1" -c:v libx264 -crf 21 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$2"
ffprobe -v error -show_entries format=duration,size:stream=width,height -of default=nw=1 "$2"
