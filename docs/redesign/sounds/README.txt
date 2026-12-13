Chaupal "Mela" sound set (original, synthesized; free to use, no licence needed)
Copy res_raw/*.ogg into mobile/android/app/src/main/res/raw/ (mono 44.1 kHz Vorbis, 136 KB total).
Replaces: dice, six, token_enter, capture, token_home, ladder, snake, losing.
New:      token_step (play once per square, SoundPool rate 1,1.125,1.25,1.5,1.667,2 cycling),
          your_turn, win, tap.
Regenerate or tweak: python3 source/make_sounds.py outdir   (numpy + scipy)
