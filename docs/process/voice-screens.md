# Setting up a screen that speaks

Status: current · Spec: [A-10](../specs/scheduling/A-10-voice-calling.md) criteria 17, 26, 29 · Slice: [A-10-05](../slices/A-10-05-ui-settings-log-and-packs.md) · The pack itself: [voice-pack.md](voice-pack.md)

Done once for each waiting room, before its first day. The owner sees the short form of these steps on «الصوت», «قبل أول يوم».

## Any screen
1. **The TV's own volume** above half, and its sleep timer off. Shifa sets the volume of its sound only; it cannot raise the TV's. A screen that stays weaker or louder than the others takes a correction on «الصوت», «الشاشات التي تتكلّم».
2. **One speaker a hall.** Two screens that speak in one hall are heard as an echo: leave one speaking and set the others to «تعرض فقط».
3. **Listen from the back of the hall**: «الشاشات», the screen's menu, «اختبار الصوت». Correct the volume until the number is clear there with people talking.

## An Android TV box with Fully Kiosk
1. Set the start address to the waiting-room page (`/tv`) and pair it with the code from «الشاشات».
2. Turn on **Launch on Boot** ([device management](https://www.fully-kiosk.com/docs/en/configuration/device-management)), so the sound returns by itself after a power cut. With kiosk mode on and the home button disabled, Fully starts on boot without it.
3. **Prove it**: pull the box's plug, put it back, touch nothing, then call a number. Some boxes hold back apps at start; there, turning kiosk mode on and accepting Fully as the home app has helped.
4. Spike [S6](../spikes/s6-voice.md) heard calls on the free version with no press. If a box still shows «اضغط لتفعيل الصوت», press it once after each start.

Start on boot has not been proven on a box sold locally yet: step 3 is part of every set-up until it is.

## A computer with Chrome (or the reception's second window)
Chrome keeps a page silent until somebody presses on it ([autoplay policy](https://developer.chrome.com/blog/autoplay)). Either:
- press «اضغط لتفعيل الصوت» on the screen once after each start; or
- start Chrome with its autoplay option, from a shortcut in the Startup folder: `"C:\Program Files\Google\Chrome\Application\chrome.exe" --autoplay-policy=no-user-gesture-required https://<clinic web>/`. Close every Chrome window first: the option is read only when Chrome starts; or
- on managed computers, put the clinic's address in the policy `AutoplayAllowlist`.

The same shortcut may carry `--kiosk-printing` ([ticket printing](ticket-printing.md)).

## When nothing is heard
| On the screen or «سجل النداءات» | What to do |
|---|---|
| «اضغط لتفعيل الصوت» | Press the screen once; then the autoplay option above |
| «بلا عبارة صوتية» beside a room | Choose its phrase on «الصوت», «ما يُقال لكل غرفة» |
| «لم ينزل صوت هذا الرقم بعد» | The box is still downloading the pack: keep it connected a few minutes |
| Muted, or a quiet time | Unmute from «الدور اليوم», or change the periods on «الصوت» |
| «سُمعت», and the hall heard nothing | The TV's own volume, its input, or its cable |
