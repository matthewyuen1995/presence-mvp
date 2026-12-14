/* Presence — Bi-Directional Recommendation Engine (Release vs. Heat & Tone) + Full Curriculum */
(() => {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* ---------- Polarity Profiles (Hanin IZOF + Voice Aerodynamics) ---------- */
  const POLARITIES = {
    release: {
      key: 'release',
      badge: 'Down-regulate · Release tension',
      title: 'Over-braced',
      shortTitle: 'Release tension',
      summary: 'Protective tension in your neck, shoulders, or breath is narrowing your voice and speeding your pace.',
      principle: 'Dropping excess jaw, shoulder, and laryngeal brace frees your natural chest resonance and slows the room down.'
    },
    heat: {
      key: 'heat',
      badge: 'Up-regulate · Build heat & tone',
      title: 'Under-activated',
      shortTitle: 'Build heat & tone',
      summary: 'You have no excess nervous tension — instead, postural tone and subglottic air pressure are running low.',
      principle: 'Telling a relaxed, low-energy body to “sigh and relax” drains presence further. Brief isometric tone and rib breath wake up immediate warmth and projection — no gym needed.'
    },
    tonus: {
      key: 'tonus',
      badge: 'Active ready tonus · Expand range',
      title: 'Grounded & ready',
      shortTitle: 'Active tonus',
      summary: 'Grounded support underneath with an unbraced throat on top — ready to train expressive range and listening.',
      principle: 'With baseline tension and energy balanced, presence grows by owning two-second pauses, clean downward endings, and outward focus.'
    }
  };

  /* ---------- 12 Guided Practices Across All 4 Dimensions (Release + Heat/No-Gym + Range) ---------- */
  const PRACTICES = [
    /* ===== BODY & WEIGHT (EARTH) ===== */
    {
      id: 'earth-release',
      dim: 'body',
      el: 'earth',
      polarity: 'release',
      tag: 'Release ↓',
      title: 'Jaw, neck & shoulder unbrace',
      subtitle: 'Unlock knees, hiked traps, and jaw armour',
      minutes: 3,
      brief: 'Three minutes standing. Releases protective bracing in the upper traps, jaw, and knees so your weight drops cleanly into the floor.',
      mechanism: 'When watched, sympathetic nerves hike the shoulders and lock the knees, creating micro-sway. Softening the knees and dropping the shoulder girdle gives balance a quiet anchor.',
      after: ['Unbraced.', 'Weight in your heels.'],
      steps: [
        [25, 'Stand feet hip-width apart. Unlock your knees by two millimetres so your heels take your real weight.'],
        [30, 'Inhale and deliberately hike your shoulders toward your ears. Hold two seconds, then drop them completely on an audible sigh. Repeat once.', 'breath'],
        [30, 'Part your back teeth slightly. Let your tongue rest wide and heavy on the floor of your mouth.'],
        [35, 'Let the crown of your head float up while your arms hang heavy from your collarbones, like coats on a rack.'],
        [30, 'Sway gently forward and back, smaller each time, until standing costs almost zero effort.'],
        [25, 'Look out at eye height. Notice both side walls without turning your head.']
      ]
    },
    {
      id: 'earth-heat',
      dim: 'body',
      el: 'earth',
      polarity: 'heat',
      tag: 'Heat & tone ↑',
      title: 'Three-minute postural endurance & heat',
      subtitle: 'No-gym isometric wake-up for flat or slumped energy',
      minutes: 3,
      brief: 'Three minutes standing. Wakes up slow-twitch postural endurance in your deep neck flexors, mid-back, and glutes without a gym.',
      mechanism: 'Roughly a quarter of physical presence is local slow-twitch postural tone undermined by hours at screens. Short isometric holds switch on spinal support and physical heat in under three minutes.',
      after: ['Switched on.', 'Tall without stiffness.'],
      steps: [
        [30, 'Stand tall and press both heels firmly into the floor, engaging your glutes and quads at forty percent effort for twenty seconds. Feel heat rise.'],
        [35, 'Bring palms together in front of your sternum. Press palms firmly together for fifteen seconds to wake up chest and upper-back tone, then release arms wide.'],
        [35, 'Draw your chin gently straight back two centimetres so your ears stack directly over your shoulders. Hold that tall neck length while breathing low.'],
        [35, 'Turn your thumbs slightly outward so your collarbones widen, gently drawing shoulder blades flat against your ribs. Hold steady endurance.'],
        [25, 'Keep thirty percent of that deep spinal support while letting your jaw and throat go completely soft.'],
        [20, 'Step forward one pace and stop cleanly. Feel the room meet your height.']
      ]
    },
    {
      id: 'earth-floor',
      dim: 'body',
      el: 'earth',
      polarity: 'tonus',
      tag: 'Range & poise',
      title: 'Arrival & doorway stillness',
      subtitle: 'Enter a room, claim your width, and settle cleanly',
      minutes: 2,
      brief: 'Two minutes moving then standing. Practises walking into a space and coming to complete stillness without adjusting clothes or shifting weight.',
      mechanism: 'Observers read status and self-assurance within seconds of entry from deceleration and stillness — stopping without restless self-touch signals immediate ease.',
      after: ['Planted.', 'No extra movement.'],
      steps: [
        [25, 'Stand three steps back from an imaginary doorway. Feel your feet inside your shoes.'],
        [30, 'Walk three unhurried steps forward and stop cleanly on both feet — zero extra shuffle after stopping.'],
        [35, 'Let your hands stay completely quiet at your sides. Resist touching your face, watch, or pockets.'],
        [30, 'Take one slow breath into your lower ribs while holding calm, wide gaze across the room.']
      ]
    },

    /* ===== BREATH & COMPOSURE (AIR) ===== */
    {
      id: 'air-release',
      dim: 'breath',
      el: 'air',
      polarity: 'release',
      tag: 'Release ↓',
      title: 'Exhale-led cyclic sigh',
      subtitle: 'Fastest physiological down-shift for wired nerves',
      minutes: 3,
      brief: 'Three minutes standing or sitting. Uses physiological double-inhales and extended exhales to slow heart rate rapidly.',
      mechanism: 'Stanford clinical trials (Balban et al., 2023) showed exhale-emphasized cyclic sighing outperforms mindfulness meditation for lowering autonomic arousal in real time.',
      after: ['Settled.', 'Heart rate down.'],
      steps: [
        [25, 'Rest one hand over your lower ribs. Let your belly and shoulders soften.'],
        [40, 'Inhale through your nose, pause, sip one small extra top-up inhale, then sigh all the air out slowly through your mouth. Repeat twice.', 'breath'],
        [80, 'Now follow the soft tone: inhale quietly through your nose for four, exhale smoothly for six.', 'pace'],
        [25, 'Let your breathing return to effortless rhythm while keeping your eyes open on the room.']
      ]
    },
    {
      id: 'air-heat',
      dim: 'breath',
      el: 'air',
      polarity: 'heat',
      tag: 'Heat & tone ↑',
      title: 'Brisk rib activation & pressure',
      subtitle: 'Raise alertness and subglottic air support when tired',
      minutes: 2,
      brief: 'Two minutes standing. Replaces shallow screen-fatigue breathing with active 360-degree rib expansion and crisp air readiness.',
      mechanism: 'Low presence often comes from under-arousal and collapsed rib excursion. Active nasal rib inflows increase alertness and build the subglottic air cushion a resonant voice needs.',
      after: ['Alert.', 'Ribs awake.'],
      steps: [
        [25, 'Wrap both hands around the sides of your lower ribcage, thumbs toward your back.'],
        [45, 'Take ten brisk, lively nasal breaths — pushing your side ribs outward into your palms on every inhale, crisp release on every exhale.', 'heatpace'],
        [30, 'Take one full rib inhale, keep your ribs wide and buoyant, and count aloud from one to eight on a steady stream of air.'],
        [25, 'Drop your hands. Feel the lift under your sternum and clear alertness behind your eyes.']
      ]
    },
    {
      id: 'air-pause',
      dim: 'breath',
      el: 'air',
      polarity: 'tonus',
      tag: 'Range & poise',
      title: 'Composure inside silence',
      subtitle: 'Breathe comfortably inside two-second gaps',
      minutes: 3,
      brief: 'Three minutes out loud. Trains brisk, natural phrasing paired with unhurried two-second silent pauses instead of filler words.',
      mechanism: 'Speaking artificially slowly actually lowers perceived competence; real gravitas comes from natural brisk phrasing separated by clean, comfortable silences.',
      after: ['Unhurried.', 'Silence belongs to you.'],
      steps: [
        [25, 'Breathe low into your ribs. Notice the impulse to fill silence with “um” or rushing.'],
        [35, 'Say one sentence aloud about what matters today — at your natural brisk pace — then close your mouth and breathe once through your nose.'],
        [40, 'Speak a second sentence, then hold a full two-second silence while keeping warm eye level on the wall ahead.'],
        [40, 'Deliver two sentences back-to-back, planting a clean two-second stillness between them.'],
        [25, 'Notice how silence feels longer inside your head than it sounds in the room.']
      ]
    },

    /* ===== VOICE & RESONANCE (FIRE) ===== */
    {
      id: 'fire-release',
      dim: 'voice',
      el: 'fire',
      polarity: 'release',
      tag: 'Release ↓',
      title: 'Open throat & sternum hum',
      subtitle: 'Free extrinsic neck tension so chest warmth comes through',
      minutes: 3,
      brief: 'Three minutes out loud. Releases constriction around the larynx so vibration drops naturally from your throat into your sternum.',
      mechanism: 'Extrinsic laryngeal tension pinches the vocal tract, stripping low harmonics and raising jitter. Semi-occluded humming equalizes vocal-tract pressure so the folds vibrate freely.',
      after: ['Resonant.', 'Free in the throat.'],
      steps: [
        [25, 'Place two fingers flat against your sternum. Yawn gently with lips closed to create space at the back of your throat.'],
        [35, 'On an easy M-M-M hum, find a comfortable low-mid note until you feel clear vibration under your fingers on your chest.'],
        [35, 'Glide smoothly on an N-G sound from low to mid-high and back down, keeping zero grip in your neck.'],
        [40, 'Hum for two seconds, then open straight into speech: “mmmmm — Let me share what matters here.” Feel the same chest warmth continue.'],
        [30, 'Speak two natural lines to the far wall without pushing — let resonance carry the volume.']
      ]
    },
    {
      id: 'fire-heat',
      dim: 'voice',
      el: 'fire',
      polarity: 'heat',
      tag: 'Heat & tone ↑',
      title: 'Subglottic power & room projection',
      subtitle: 'Wake up abdominal air drive for quiet or flat voices',
      minutes: 3,
      brief: 'Three minutes out loud. Builds crisp abdominal breath support and forward vocal energy so your voice fills a room effortlessly.',
      mechanism: 'A quiet, breathy voice lacks subglottic air pressure beneath the vocal folds. Engaging lower abdominal support and clean consonant onsets projects warmth without shouting.',
      after: ['Projected.', 'Room-filling warmth.'],
      steps: [
        [25, 'Stand tall. Place one palm below your navel and give three short, crisp “Ha! Ha! Ha!” pulses — feeling your lower belly bounce inward.'],
        [35, 'Inhale wide into your ribs, then sustain a strong, vibrant “Vvvvvv” buzz on your lower lip for six seconds powered from your ribs.'],
        [40, 'Pick a spot on the farthest wall. Count “One, two, three, four, five” sending each number cleanly to that back wall with lively pitch movement.'],
        [40, 'Say aloud with warm energy: “Here is where we are going next.” Let your pitch rise on the key word and land cleanly downward at the end.'],
        [25, 'Say one sentence of your own to the back of the room, then let the silence sit.']
      ]
    },
    {
      id: 'fire-landing',
      dim: 'voice',
      el: 'fire',
      polarity: 'tonus',
      tag: 'Range & poise',
      title: 'Expressive range & downward landings',
      subtitle: 'Pair living vocal melody with decisive sentence endings',
      minutes: 3,
      brief: 'Three minutes out loud. Prevents both flat monotone “fake deep voice” and nervous upward inflection on recommendations.',
      mechanism: 'Charisma acoustics research (Niebuhr, 2019) proves people trust expressive pitch range during a thought paired with a clean downward pitch drop on the final word.',
      after: ['Decisive.', 'Every ending landed.'],
      steps: [
        [25, 'Shake out any stiffness. Never force a monotone low voice — keep your natural living melody.'],
        [40, 'Speak a question upward first, then state an answer where the final word drops downward like a stone settling on riverbed.'],
        [45, 'Practise a real recommendation aloud: let your voice move warmly through the middle, then drop pitch cleanly on the final word and stop.'],
        [35, 'Deliver your price, ask, or decision once more — downward final word, mouth gently closed, zero nervous qualifier afterward.']
      ]
    },

    /* ===== ATTENTION & CONNECTION (WATER) ===== */
    {
      id: 'water-release',
      dim: 'attention',
      el: 'water',
      polarity: 'release',
      tag: 'Release ↓',
      title: 'Peripheral room soften',
      subtitle: 'Switch off internal self-monitoring and tunnel vision',
      minutes: 2,
      brief: 'Two minutes eyes open. Shifts your visual system out of anxious focal tunnel vision into wide peripheral awareness.',
      mechanism: 'Self-conscious anxiety locks focal vision and fuels internal self-critique. Expanding peripheral gaze shifts attention externally, immediately improving motor and vocal fluency (Wulf, 2013).',
      after: ['Outward.', 'Out of your head.'],
      steps: [
        [25, 'Look straight ahead at a single point across the room. Notice how narrow your focus feels when concentrating.'],
        [35, 'Without moving your eyeballs from that centre point, widen your awareness until you can detect both the left wall and right wall simultaneously.'],
        [35, 'Include the ceiling and floor in your wide visual field while taking two slow, quiet nasal breaths.', 'pace'],
        [25, 'Keep that wide, soft room awareness as you turn your head naturally toward one object and really see its colour and texture.']
      ]
    },
    {
      id: 'water-heat',
      dim: 'attention',
      el: 'water',
      polarity: 'heat',
      tag: 'Heat & tone ↑',
      title: 'Direct spark & facial warmth',
      subtitle: 'Wake up expressive eyes and social energy after screen hours',
      minutes: 2,
      brief: 'Two minutes standing. Clears deadpan “screen face” so people feel genuine warmth and recognition the moment you greet them.',
      mechanism: 'Hours staring at monitors flatten zygomatic and peri-orbital facial muscle tone (“screen mask”), causing resting expressions to read unintendedly cold or distant.',
      after: ['Warm.', 'Eyes alive.'],
      steps: [
        [25, 'Scrunch your whole face tightly for four seconds — eyes, cheeks, forehead — then open wide in surprise and let everything relax warm.'],
        [35, 'Picture someone you are genuinely delighted to run into walking through the door right now. Feel the micro-lift around the corners of your eyes.'],
        [35, 'Keep that genuine recognition behind your eyes and say aloud warmly: “Good to see you — how has your week been?”'],
        [25, 'Hold warm, steady eye level for one full quiet breath, curious for their answer rather than your next line.']
      ]
    },
    {
      id: 'water-anti-mirror',
      dim: 'attention',
      el: 'water',
      polarity: 'tonus',
      tag: 'Range & poise',
      title: 'Anti-self-view transition',
      subtitle: 'Break the Zoom-mirror habit before real human contact',
      minutes: 2,
      brief: 'Two minutes before stepping away from your desk. Clears chronic self-watching so your attention lands 100% on the other human.',
      mechanism: 'Video-call self-view conditions us to monitor our own face while speaking (Bailenson, 2021). Presence returns the instant curiosity shifts entirely onto the other person’s state.',
      after: ['Present.', 'Zero self-mirror.'],
      steps: [
        [25, 'Step away from your screen. Look out a window or across the farthest distance available to relax eye convergence.'],
        [35, 'Name three physical details in the room aloud — shifting 100 percent of your attention onto what is outside you.'],
        [35, 'Decide one simple curiosity before your next interaction: watch for how the other person’s shoulders and tone sound underneath their words.'],
        [25, 'Take one easy breath and walk out with your phone away.']
      ]
    }
  ];

  /* ---------- 5 One-Off "Before a Room" Situational Resets ---------- */
  const ROOMS = [
    {
      id: 'room-speech',
      label: 'Speech, stage or performance',
      energy: 'Radiant, room-filling energy',
      minutes: 4,
      el: 'fire',
      target: { breath: 0.86, voice: 0.92, body: 0.90, attention: 0.82 },
      why: 'Stage presence needs BOTH an unbraced throat and active postural & vocal heat so you fill the back row without straining.',
      walkInCue: 'Plant both feet, take in the back row on one quiet inhale, then land word one.',
      steps: [
        [30, 'Hike your shoulders on an inhale, then drop them completely on a long sigh to clear backstage adrenaline.', 'breath'],
        [35, 'Press heels firmly into the floor and draw your spine tall — waking up active leg and core heat underneath a loose jaw.'],
        [40, 'Fingers on your sternum: hum an easy low-mid note, glide up and down, then open into one resonant line aimed at the back wall.'],
        [35, 'Widen your gaze to hold both side walls and the back row at once. Picture receiving the room warmly before speaking word one.'],
        [25, 'Speak your opening sentence aloud at natural brisk pace, drop the final word downward, and hold two seconds of calm stillness.']
      ]
    },
    {
      id: 'room-pitch',
      label: 'High-stakes pitch or ask',
      energy: 'Steady, decisive gravitas',
      minutes: 2,
      el: 'air',
      target: { breath: 0.88, voice: 0.85, body: 0.84, attention: 0.68 },
      why: 'The #1 leak in negotiations and asks is bracing your throat and rushing to explain right after stating your number or recommendation.',
      walkInCue: 'Land your recommendation downward, close your mouth, and let them speak first.',
      steps: [
        [30, 'Two physiological cyclic sighs: double nasal inhale, slow extended exhale to steady your heart rate.', 'breath'],
        [30, 'Unlock your jaw and stack your head cleanly over your collarbones — heavy in your chair or heels.'],
        [35, 'State your core ask or price aloud once: drop pitch cleanly on the final word, then hold three full seconds of silence without justifying.'],
        [25, 'One quiet rib breath. Walk in ready to listen more than you explain.']
      ]
    },
    {
      id: 'room-date',
      label: 'Date or deep 1-on-1',
      energy: 'Warm, magnetic connection',
      minutes: 2,
      el: 'water',
      target: { breath: 0.80, voice: 0.56, body: 0.64, attention: 0.95 },
      why: 'Intimate presence collapses when you monitor how you are coming across instead of receiving the person in front of you.',
      walkInCue: 'Wait one quiet inhale after their final word before you answer.',
      steps: [
        [25, 'Drop your shoulders and soften your belly so your breath moves low and unhurried.', 'pace'],
        [30, 'Soften your peripheral vision — wide, warm eyes rather than intense staring or darting away.'],
        [35, 'Bring genuine curiosity online: your only job in the first five minutes is noticing how they actually feel underneath their words.'],
        [20, 'Phone on silent and out of sight. Walk in unhurried.']
      ]
    },
    {
      id: 'room-crowd',
      label: 'Walking into strangers',
      energy: 'Open, grounded approachability',
      minutes: 2,
      el: 'earth',
      target: { breath: 0.76, voice: 0.65, body: 0.88, attention: 0.82 },
      why: 'Social rooms punish both defensive hunching (checking your phone) and anxious rushing.',
      walkInCue: 'Pause one breath in the doorway with open collarbones before walking to your first spot.',
      steps: [
        [25, 'Press feet into the ground and widen your collarbones — open front of chest, heavy relaxed arms.'],
        [30, 'Wake up warm recognition around your eyes, clearing any tired work-day expression.'],
        [35, 'Practise the doorway beat: step forward, pause cleanly for one breath scanning the whole room warmly, never reaching for your phone.'],
        [20, 'Pick one person or group and walk over at three-quarter speed.']
      ]
    },
    {
      id: 'room-slump',
      label: '3pm screen slump / low energy',
      energy: 'Up-regulated alert warmth',
      minutes: 2,
      el: 'fire',
      target: { breath: 0.75, voice: 0.76, body: 0.84, attention: 0.78 },
      why: 'After hours at a keyboard you are not anxious — you are hypo-tonic and collapsed. You need heat and postural tone, not relaxation.',
      walkInCue: 'Walk into your next room phone-in-pocket, chest buoyant, eyes up.',
      steps: [
        [30, 'Stand up. Press palms firmly together in front of your chest for twelve seconds while driving heels into the floor to build immediate heat.'],
        [35, 'Eight brisk nasal rib breaths — expanding your side ribs wide to clear brain fog and raise air pressure.', 'heatpace'],
        [30, 'Hum brightly into your sternum, then project one lively greeting across the room to wake up vocal cord closure.'],
        [25, 'Scrunch and release your face, lift your gaze to horizon level, and step away from the screen.']
      ]
    }
  ];

  /* ---------- Interactive Listening Lines (Water Lab) ---------- */
  const LISTENING_LINES = [
    'I thought you’d be happy for me.',
    'Can I be honest with you about something?',
    'I’m not sure my idea actually landed in there.',
    'You always seem calm under pressure — how do you do that?',
    'I’ve had the strangest week, honestly.',
    'I wasn’t sure you still wanted to make time for this.'
  ];

  /* ---------- Live Speaking Prompts (for 20s Read & Sensor Labs) ---------- */
  const READ_PROMPTS = [
    'Talk for ten seconds about something you’re building or working on right now, and why it matters to you.',
    'Explain a decision or recommendation you recently made as if speaking to someone across the table.',
    'Describe a place or project that genuinely energises you, speaking naturally to the lens.'
  ];

  /* ---------- Deterministic Recommendation & Polarity Engine ---------- */
  function evaluateBaseline({ voice, pose, answers = {} }) {
    // Combine real sensor metrics with user's internal felt-state answers
    const sc = { body: 0.56, breath: 0.56, voice: 0.56, attention: 0.56 };
    const notes = {};

    // 1. Voice & Breath from acoustic DSP (or self-report fallback)
    if (voice) {
      sc.voice = voice.voiceScore;
      sc.breath = voice.breathScore;

      if (voice.flags.isStrained || voice.flags.isRushing) {
        notes.voice = voice.flags.isRushing
          ? `Pace climbed (${voice.syllableRate} syl/s) with mild throat tension — releasing jaw and shoulder brace will let chest warmth through.`
          : `Acoustic jitter (${voice.jitterPct}%) suggests neck/throat squeeze — humming into your sternum will free resonance.`;
      } else if (voice.flags.isLowEnergy || voice.flags.isMonotone) {
        notes.voice = voice.flags.isLowEnergy
          ? `Relaxed throat, but low air drive (${voice.dynamicHeadroomDb} dB headroom) — building rib pressure and vocal heat will project your voice.`
          : `Pitch stayed narrow (${voice.stSD} semitones) — adding vocal heat and downward landings will make lines land.`;
      } else {
        notes.voice = `Warm resonance (${voice.f0Median} Hz median, ${voice.stSD} st range) with ${Math.round(voice.landingRatio * 100)}% clean downward landings.`;
      }

      if (voice.flags.isScarcePauses) {
        notes.breath = `Only ${Math.round(voice.pauseRatio * 100)}% pause space between phrases — owning two-second silences will immediately boost gravitas.`;
      } else if (answers.breath === 'high' || answers.breath === 'held') {
        sc.breath = clamp(sc.breath * 0.7 + 0.14, 0.28, 0.88);
        notes.breath = 'You noted breath rises or holds under pressure — exhale-led pacing will anchor composure.';
      } else {
        notes.breath = `Balanced phrasing (${Math.round(voice.pauseRatio * 100)}% pause ratio) with steady air support.`;
      }
    } else {
      const vMap = { rush: 0.40, quiet: 0.38, steady: 0.72 };
      sc.voice = vMap[answers.voice] ?? 0.52;
      notes.voice =
        answers.voice === 'rush' ? 'Under pressure your voice speeds up and climbs.' :
        answers.voice === 'quiet' ? 'Your voice tends to go quiet or under-powered — vocal heat will help.' :
        'Your voice stays reasonably steady, ready to expand range and landings.';

      const bMap = { high: 0.38, held: 0.36, shallow: 0.42, low: 0.74 };
      sc.breath = bMap[answers.breath] ?? 0.52;
      notes.breath =
        answers.breath === 'high' || answers.breath === 'held'
          ? 'Breath climbs or locks under eyes — exhale-led release comes first.'
          : answers.breath === 'shallow'
          ? 'Low, tired breath energy — brisk rib activation will raise air pressure.'
          : 'Breath stays fairly low and accessible.';
    }

    // 2. Body & Weight from camera pose/stillness + internal tension tendency
    const tendency = answers.tendency || 'balanced'; // 'tight' | 'flat' | 'balanced'
    if (pose) {
      let bodyBase = pose.stillnessScore;
      if (pose.shoulderHike) bodyBase = clamp(bodyBase - 0.14, 0.28, 0.88);
      if (tendency === 'flat' && bodyBase > 0.65) {
        // Stillness can also happen when slumped/under-activated!
        bodyBase = clamp(bodyBase - 0.16, 0.34, 0.78);
      }
      sc.body = Number(bodyBase.toFixed(2));
      if (pose.shoulderHike) {
        notes.body = 'Camera caught subtle upper-shoulder lift when you started speaking — dropping trap brace will settle your frame.';
      } else if (pose.fidgeting) {
        notes.body = 'Weight shifted while speaking — grounding through your heels will quiet extra motion.';
      } else if (tendency === 'flat') {
        notes.body = 'Still frame, though you report low physical energy — 3-minute postural endurance holds will wake up tall tone.';
      } else {
        notes.body = 'Steady, centred carriage in frame without restless sway.';
      }
    } else {
      sc.body = tendency === 'tight' ? 0.42 : tendency === 'flat' ? 0.40 : 0.68;
      notes.body =
        tendency === 'tight' ? 'You carry protective tension in neck, jaw, or shoulders under eyes.' :
        tendency === 'flat' ? 'Postural tone tends to slump or drain after screen hours — isometric heat will lift carriage.' :
        'Balanced baseline stance ready for stillness and doorway drills.';
    }

    // 3. Attention & Connection
    const attMap = { stay: 0.76, self: 0.40, flat: 0.44 };
    sc.attention = attMap[answers.attention] ?? 0.58;
    notes.attention =
      answers.attention === 'self' ? 'Attention pulls inward into self-monitoring — wide peripheral gaze will free you.' :
      answers.attention === 'flat' ? 'After screen hours social spark feels muted — direct warmth drills will wake connection.' :
      'Eyes stay outward with people — listening reps will deepen magnetic presence.';

    // 4. Polarity Determination (50% Sensor + 50% Felt Tendency at Onboarding)
    let tensionPts = 0;
    let lowHeatPts = 0;

    if (voice) {
      tensionPts += voice.tensionSignal * 1.15;
      lowHeatPts += voice.lowHeatSignal * 1.15;
    }
    if (pose) {
      if (pose.shoulderHike || pose.fidgeting) tensionPts += 0.42;
    }
    if (tendency === 'tight') tensionPts += 0.55;
    if (tendency === 'flat') lowHeatPts += 0.60;
    if (answers.breath === 'high' || answers.breath === 'held') tensionPts += 0.25;
    if (answers.voice === 'quiet' || answers.breath === 'shallow') lowHeatPts += 0.30;

    let polarity = 'tonus';
    if (tensionPts >= 0.52 && tensionPts >= lowHeatPts + 0.08) polarity = 'release';
    else if (lowHeatPts >= 0.50 && lowHeatPts > tensionPts) polarity = 'heat';

    return {
      scores: sc,
      notes,
      polarity,
      tensionPts: Number(tensionPts.toFixed(2)),
      lowHeatPts: Number(lowHeatPts.toFixed(2))
    };
  }

  function recommendToday(state) {
    const read = state.latestRead || state.baselineRead;
    const arrival = state.arrival || 'auto'; // 'auto' | 'tight' | 'flat' | 'steady'
    const goalDim = state.prefs?.goalDim || 'auto';

    // 50% Sensor Read + 30% Live Arrival Check + 20% Goal / Weakest Dimension
    let polarity = read?.polarity || 'release';
    if (arrival === 'tight') polarity = 'release';
    else if (arrival === 'flat') polarity = 'heat';
    else if (arrival === 'steady' && read?.polarity === 'tonus') polarity = 'tonus';
    else if (arrival === 'steady') polarity = 'tonus';

    // Pick lowest-scoring dimension (weighted slightly toward user's chosen focus)
    const scores = read?.scores || { body: 0.5, breath: 0.5, voice: 0.5, attention: 0.5 };
    const dims = ['body', 'breath', 'voice', 'attention'];
    dims.sort((a, b) => {
      const sa = scores[a] - (goalDim === a ? 0.09 : 0);
      const sb = scores[b] - (goalDim === b ? 0.09 : 0);
      return sa - sb;
    });
    const targetDim = dims[0];

    const primary =
      PRACTICES.find(p => p.dim === targetDim && p.polarity === polarity) ||
      PRACTICES.find(p => p.polarity === polarity) ||
      PRACTICES[0];

    const secondary =
      PRACTICES.find(p => p.id !== primary.id && p.polarity === polarity) ||
      PRACTICES.find(p => p.id !== primary.id && p.dim === targetDim) ||
      PRACTICES[1];

    const polInfo = POLARITIES[polarity];
    let why = '';
    if (arrival === 'flat' || (arrival === 'auto' && polarity === 'heat')) {
      why = 'You have low tension right now — calming relaxation drills would drain your presence further. This builds postural tone, air support, and warmth without a gym.';
    } else if (arrival === 'tight' || (arrival === 'auto' && polarity === 'release')) {
      why = 'Your system is carrying protective tension — releasing jaw, shoulder, and breath brace first will let your natural authority come through.';
    } else {
      why = 'Your baseline tension and energy are balanced — today expands your vocal pause ownership, downward landings, and outward connection.';
    }

    return { polarity, polInfo, targetDim, primary, secondary, why };
  }

  window.PresenceActivities = {
    POLARITIES,
    PRACTICES,
    ROOMS,
    LISTENING_LINES,
    READ_PROMPTS,
    evaluateBaseline,
    recommendToday
  };
})();
