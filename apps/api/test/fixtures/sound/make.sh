#!/bin/bash
# Makes the sample sound files of this folder again: 0.4 seconds of one tone in every container the api takes, each
# with a title, an artist, a place, a device, a comment and a day written into it (DECISIONS MO-11-26).
#
# The tests only read the files; nothing runs this script. It needs ffmpeg (made with 9.0.2), and the files it writes
# differ a little from one ffmpeg to the next, which the tests do not mind. Usage: bash make.sh
set -eu
cd "$(dirname "$0")"

TONE=(-f lavfi -i "sine=frequency=440:duration=0.4")
TAGS=(
  -metadata "title=MATCHIMA-TITLE-7Q" -metadata "artist=MATCHIMA-ARTIST-7Q"
  -metadata "location=+13.7500+100.5000/" -metadata "comment=MATCHIMA-COMMENT-7Q"
  -metadata "creation_time=2001-02-03T04:05:06Z" -metadata "date=2001-02-03"
  -metadata "model=MATCHIMA-DEVICE-7Q" -metadata "make=MATCHIMA-DEVICE-7Q"
)
OPUS=(-ar 48000 -ac 1 -c:a libopus -b:a 16k)
VORBIS=(-ar 22050 -ac 2 -c:a vorbis -strict -2 -q:a 0)
AAC=(-ar 22050 -ac 1 -c:a aac -b:a 24k)
MP3=(-ar 22050 -ac 1 -c:a libmp3lame -b:a 32k)
make() { ffmpeg -v error -y "${TONE[@]}" "$@"; }

# WAV: a LIST chunk of words and a broadcast chunk with the maker and the day
make -ar 8000 -ac 1 "${TAGS[@]}" -write_bext 1 -metadata "originator=MATCHIMA-DEVICE-7Q" \
  -metadata "description=MATCHIMA-COMMENT-7Q" tagged.wav
# MP3: a tag in front (ID3v2.3), a tag behind (ID3v1), and the encoder's own first frame
make "${MP3[@]}" -id3v2_version 3 -write_id3v1 1 "${TAGS[@]}" tagged.mp3
# Ogg: the list of comments is the second packet
make "${OPUS[@]}" "${TAGS[@]}" tagged-opus.ogg
make "${VORBIS[@]}" "${TAGS[@]}" tagged-vorbis.ogg
# WebM: tags, the day and the writing program; with Vorbis the comments also stand in the codec's own headers
make "${OPUS[@]}" "${TAGS[@]}" tagged-opus.webm
make "${VORBIS[@]}" "${TAGS[@]}" tagged-vorbis.webm
# ... and written while recording, as a browser does: the segment has no length
make "${OPUS[@]}" "${TAGS[@]}" -f webm -live 1 tagged-live.webm
# MP4: the tables behind the sound, in front of it, and in pieces as a browser records
make "${AAC[@]}" "${TAGS[@]}" tagged.m4a
make "${AAC[@]}" "${TAGS[@]}" -movflags +faststart tagged-faststart.m4a
make "${AAC[@]}" "${TAGS[@]}" -movflags +frag_keyframe+empty_moov+default_base_moof -f mp4 tagged-frag.m4a
# ... with the place the way a phone writes it: as a named key, and as the QuickTime field
make "${AAC[@]}" "${TAGS[@]}" -metadata "com.apple.quicktime.location.ISO6709=+13.7500+100.5000/" \
  -movflags use_metadata_tags -f ipod tagged-keys.m4a
make "${AAC[@]}" "${TAGS[@]}" -f mov tagged-qt.m4a
ls -l | awk 'NR>1 && $9 != "make.sh" {print $5, $9}'
