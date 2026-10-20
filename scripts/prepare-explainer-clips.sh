#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Reuse the project's narrated video at its original playback speed.
# Crop the repeated section title and narration subtitle band; retain diagram labels.
for entry in 'command-execution-gap 5 11 9' 'command-optimization 16 18.5 16'; do
  read -r name start duration poster_time <<< "$entry"
  ffmpeg -hide_banner -loglevel error -y -ss "$start" -t "$duration" \
    -i assets/videos/overview.mp4 -an \
    -vf 'crop=1232:568:24:96,tpad=start_mode=clone:start_duration=0.4:stop_mode=clone:stop_duration=1' \
    -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -movflags +faststart \
    "assets/videos/$name-loop.mp4"
  ffmpeg -hide_banner -loglevel error -y -ss "$poster_time" \
    -i "assets/videos/$name-loop.mp4" -frames:v 1 -c:v libwebp -quality 90 \
    "assets/images/$name-loop.webp"
done
