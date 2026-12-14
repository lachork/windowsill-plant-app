/* Windowsill care library + plant doctor data.
 * Intervals are deliberately conservative starting points (under-watering is
 * easier to fix than root rot). Pet safety follows the ASPCA toxic / non-toxic
 * plant lists; where ASPCA has no entry we say so and err on "keep away".
 * shape: how the plant is drawn on the windowsill ("fan" | "tall" | "round" | "trail" | "spiky").
 */
'use strict';

const CARE_LIBRARY = [
  {
    key: 'pothos', name: 'Pothos', botanical: 'Epipremnum aureum', shape: 'trail',
    waterEveryDays: 9, feedEveryDays: 30, light: 'medium',
    lightText: 'Low to bright indirect light. More light means faster growth and brighter variegation.',
    humidity: 'Average room humidity is fine.',
    temperature: '15–30 °C (60–85 °F)',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Yellow leaves from soggy soil', 'Long bare vines in low light', 'Brown edges when left bone-dry too long'],
    tip: 'Water when the top half of the soil is dry. Drooping leaves are its way of asking.'
  },
  {
    key: 'snake-plant', name: 'Snake plant', botanical: 'Dracaena trifasciata (Sansevieria)', shape: 'tall',
    waterEveryDays: 18, feedEveryDays: 60, light: 'medium',
    lightText: 'Anything from low light to some direct sun.',
    humidity: 'Dry air is fine.',
    temperature: '15–30 °C (60–85 °F). Keep above 10 °C (50 °F).',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Mushy, folding leaves from overwatering', 'Wrinkled leaves when very thirsty', 'Slow growth in low light'],
    tip: 'Let the soil dry out completely. In winter it may need water only once a month.'
  },
  {
    key: 'zz-plant', name: 'ZZ plant', botanical: 'Zamioculcas zamiifolia', shape: 'tall',
    waterEveryDays: 18, feedEveryDays: 60, light: 'low',
    lightText: 'Low to bright indirect light. Avoid harsh direct sun.',
    humidity: 'Dry air is fine.',
    temperature: '15–30 °C (60–85 °F)',
    cats: 'toxic', dogs: 'toxic', petNote: 'Not on the ASPCA list, but it contains calcium oxalate crystals. Treat as toxic.',
    problems: ['Yellow stems from too much water', 'Leaning stems reaching for light', 'Wrinkled stems when very dry'],
    tip: 'Its potato-like roots store water. When in doubt, wait another week.'
  },
  {
    key: 'monstera', name: 'Monstera', botanical: 'Monstera deliciosa', shape: 'fan',
    waterEveryDays: 9, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright indirect light. New leaves only split with good light.',
    humidity: 'Likes medium to high humidity.',
    temperature: '18–30 °C (65–85 °F)',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Yellow lower leaves from overwatering', 'No leaf splits in low light', 'Brown crispy edges in dry air'],
    tip: 'Water when the top 5 cm (2 in) of soil is dry, then let it drain fully.'
  },
  {
    key: 'peace-lily', name: 'Peace lily', botanical: 'Spathiphyllum spp.', shape: 'fan',
    waterEveryDays: 6, feedEveryDays: 42, light: 'medium',
    lightText: 'Medium to low indirect light. Direct sun scorches it.',
    humidity: 'Likes higher humidity.',
    temperature: '18–27 °C (65–80 °F)',
    cats: 'toxic', dogs: 'toxic', petNote: 'Not a true lily, but it irritates the mouth and stomach.',
    problems: ['Dramatic wilting when thirsty (it recovers fast)', 'Brown tips from tap water or dry air', 'No flowers in low light'],
    tip: 'Water when the top 2–3 cm (1 in) is dry. It droops clearly when it needs a drink.'
  },
  {
    key: 'spider-plant', name: 'Spider plant', botanical: 'Chlorophytum comosum', shape: 'spiky',
    waterEveryDays: 7, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright indirect light; tolerates medium light.',
    humidity: 'Average humidity is fine.',
    temperature: '13–27 °C (55–80 °F)',
    cats: 'safe', dogs: 'safe',
    problems: ['Brown tips from fluoride in tap water', 'Pale leaves in low light', 'Root rot in soggy soil'],
    tip: 'Water when the top few centimetres are dry. Rain or filtered water helps the tips.'
  },
  {
    key: 'fiddle-leaf-fig', name: 'Fiddle leaf fig', botanical: 'Ficus lyrata', shape: 'round',
    waterEveryDays: 9, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright light, some gentle direct sun is good. Hates being moved.',
    humidity: 'Medium humidity.',
    temperature: '18–30 °C (65–85 °F). No cold draughts.',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Dropping leaves after a move or draught', 'Brown spots from overwatering', 'Leaning towards the window'],
    tip: 'Water thoroughly when the top 5 cm (2 in) is dry. Keep it in one spot.'
  },
  {
    key: 'rubber-plant', name: 'Rubber plant', botanical: 'Ficus elastica', shape: 'round',
    waterEveryDays: 9, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright indirect light.',
    humidity: 'Average humidity is fine.',
    temperature: '15–30 °C (60–85 °F)',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Lower leaves dropping from overwatering', 'Leggy growth in low light', 'Dusty leaves (wipe them)'],
    tip: 'Water when the top half of the soil is dry. Less in winter.'
  },
  {
    key: 'heartleaf-philodendron', name: 'Heartleaf philodendron', botanical: 'Philodendron hederaceum', shape: 'trail',
    waterEveryDays: 8, feedEveryDays: 30, light: 'medium',
    lightText: 'Medium to bright indirect light.',
    humidity: 'Average humidity; likes more.',
    temperature: '15–30 °C (60–85 °F)',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Yellow leaves from overwatering', 'Small leaves and long gaps in low light', 'Curling leaves when thirsty'],
    tip: 'Water when the top 2–3 cm (1 in) of soil is dry.'
  },
  {
    key: 'aloe-vera', name: 'Aloe vera', botanical: 'Aloe barbadensis miller', shape: 'spiky',
    waterEveryDays: 18, feedEveryDays: 90, light: 'direct',
    lightText: 'Bright light with some direct sun.',
    humidity: 'Dry air is fine.',
    temperature: '13–27 °C (55–80 °F)',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Mushy brown leaves from overwatering', 'Thin, curling leaves when very dry', 'Stretching and pale in low light'],
    tip: 'Soak, then let the soil dry out completely. Use a pot with a drainage hole.'
  },
  {
    key: 'jade-plant', name: 'Jade plant', botanical: 'Crassula ovata', shape: 'round',
    waterEveryDays: 14, feedEveryDays: 90, light: 'direct',
    lightText: 'Bright light with a few hours of direct sun.',
    humidity: 'Dry air is fine.',
    temperature: '13–27 °C (55–80 °F)',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Shrivelled leaves when thirsty', 'Soft, dropping leaves from overwatering', 'Leggy in low light'],
    tip: 'Water when the soil is fully dry. Wrinkly leaves mean it is thirsty.'
  },
  {
    key: 'boston-fern', name: 'Boston fern', botanical: 'Nephrolepis exaltata', shape: 'spiky',
    waterEveryDays: 3, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright indirect light, no direct sun.',
    humidity: 'Needs high humidity. A bathroom or a pebble tray helps.',
    temperature: '15–24 °C (60–75 °F)',
    cats: 'safe', dogs: 'safe',
    problems: ['Crispy brown fronds in dry air', 'Shedding leaflets when the soil dries out', 'Grey, limp fronds when overwatered'],
    tip: 'Keep the soil lightly moist, never soggy. Check it every couple of days.'
  },
  {
    key: 'calathea', name: 'Calathea / prayer plant', botanical: 'Goeppertia / Maranta spp.', shape: 'fan',
    waterEveryDays: 6, feedEveryDays: 30, light: 'medium',
    lightText: 'Medium indirect light. Direct sun fades the patterns.',
    humidity: 'Likes high humidity.',
    temperature: '18–27 °C (65–80 °F)',
    cats: 'safe', dogs: 'safe',
    problems: ['Brown crispy edges from dry air or tap water', 'Curling leaves when thirsty', 'Yellow leaves when soggy'],
    tip: 'Keep slightly moist. Filtered or rain water helps prevent brown tips.'
  },
  {
    key: 'chinese-evergreen', name: 'Chinese evergreen', botanical: 'Aglaonema spp.', shape: 'fan',
    waterEveryDays: 9, feedEveryDays: 42, light: 'low',
    lightText: 'Low to medium indirect light; colourful types like more.',
    humidity: 'Average humidity is fine.',
    temperature: '18–27 °C (65–80 °F). Dislikes cold.',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Yellow leaves from overwatering', 'Brown patches from cold draughts', 'Faded colour in low light'],
    tip: 'Water when the top half of the soil is dry.'
  },
  {
    key: 'peperomia', name: 'Peperomia', botanical: 'Peperomia spp.', shape: 'round',
    waterEveryDays: 12, feedEveryDays: 60, light: 'medium',
    lightText: 'Medium to bright indirect light.',
    humidity: 'Average humidity is fine.',
    temperature: '18–27 °C (65–80 °F)',
    cats: 'safe', dogs: 'safe',
    problems: ['Mushy stems from overwatering', 'Dropping leaves when cold', 'Leggy growth in low light'],
    tip: 'Its thick leaves store water. Let the soil dry well between drinks.'
  },
  {
    key: 'string-of-pearls', name: 'String of pearls', botanical: 'Curio rowleyanus (Senecio)', shape: 'trail',
    waterEveryDays: 14, feedEveryDays: 60, light: 'bright indirect',
    lightText: 'Bright light with a little gentle direct sun.',
    humidity: 'Dry air is fine.',
    temperature: '15–27 °C (60–80 °F)',
    cats: 'toxic', dogs: 'toxic', petNote: 'Not on the ASPCA list by this name; Senecio plants are known to be toxic. Keep away.',
    problems: ['Shrivelled pearls when thirsty', 'Mushy pearls and stems from overwatering', 'Bare top in low light'],
    tip: 'Water when the soil is dry and the pearls look slightly less plump.'
  },
  {
    key: 'christmas-cactus', name: 'Christmas cactus', botanical: 'Schlumbergera spp.', shape: 'trail',
    waterEveryDays: 9, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright indirect light. Needs long nights in autumn to flower.',
    humidity: 'Likes medium humidity.',
    temperature: '15–24 °C (60–75 °F)',
    cats: 'safe', dogs: 'safe',
    problems: ['Dropping buds after being moved', 'Limp segments from too much or too little water', 'No flowers without cool, dark nights'],
    tip: 'Unlike desert cacti, it likes the soil lightly moist. Water when the top third is dry.'
  },
  {
    key: 'phalaenopsis', name: 'Moth orchid', botanical: 'Phalaenopsis spp.', shape: 'round',
    waterEveryDays: 7, feedEveryDays: 14, light: 'bright indirect',
    lightText: 'Bright indirect light. An east window is ideal.',
    humidity: 'Likes medium to high humidity.',
    temperature: '18–29 °C (65–85 °F)',
    cats: 'safe', dogs: 'safe',
    problems: ['Wrinkled, limp leaves from root rot or thirst', 'Yellowing lower leaf (normal if just one)', 'No reblooming without a cooler spell'],
    tip: 'Soak method: sit the pot in water for 10–15 minutes, then drain fully. Water when the roots look silvery.'
  },
  {
    key: 'english-ivy', name: 'English ivy', botanical: 'Hedera helix', shape: 'trail',
    waterEveryDays: 6, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright indirect light.',
    humidity: 'Likes medium humidity; dry air invites spider mites.',
    temperature: '10–21 °C (50–70 °F). Prefers it cool.',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Spider mites in warm, dry rooms', 'Crispy leaves when dry', 'Loss of variegation in low light'],
    tip: 'Keep the soil lightly moist; water when the top 2 cm (1 in) is dry.'
  },
  {
    key: 'bird-of-paradise', name: 'Bird of paradise', botanical: 'Strelitzia reginae', shape: 'tall',
    waterEveryDays: 7, feedEveryDays: 30, light: 'direct',
    lightText: 'As much bright light as possible, including direct sun.',
    humidity: 'Medium humidity.',
    temperature: '18–30 °C (65–85 °F)',
    cats: 'toxic', dogs: 'toxic', petNote: 'Mildly toxic: can cause stomach upset.',
    problems: ['Leaves splitting (natural)', 'Curling leaves when thirsty', 'Brown edges in dry air'],
    tip: 'Water when the top 5 cm (2 in) is dry. Less in winter.'
  },
  {
    key: 'basil', name: 'Basil (herb)', botanical: 'Ocimum basilicum', shape: 'round',
    waterEveryDays: 2, feedEveryDays: 21, light: 'direct',
    lightText: 'Sunniest window you have: 6+ hours of light.',
    humidity: 'Average humidity is fine.',
    temperature: '18–30 °C (65–85 °F). Cold damages it.',
    cats: 'safe', dogs: 'safe',
    problems: ['Wilting fast when dry', 'Leggy and floppy in low light', 'Black leaves from cold'],
    tip: 'Keep the soil evenly moist. Pinch off flower buds to keep leaves coming.'
  },
  {
    key: 'succulent', name: 'Succulent (general)', botanical: 'Various', shape: 'spiky',
    waterEveryDays: 14, feedEveryDays: 90, light: 'direct',
    lightText: 'Bright light with some direct sun.',
    humidity: 'Dry air is fine.',
    temperature: '13–27 °C (55–80 °F)',
    cats: 'varies', dogs: 'varies', petNote: 'Depends on the type. Jade, aloe, kalanchoe and euphorbia are toxic; haworthia and echeveria are safe.',
    problems: ['Mushy, translucent leaves from overwatering', 'Stretching and pale in low light', 'Wrinkled leaves when thirsty'],
    tip: 'Soak, then let the soil dry out completely before the next drink.'
  }
];

const CARE_BY_KEY = Object.fromEntries(CARE_LIBRARY.map(s => [s.key, s]));

/* Plant doctor. tags let the app re-rank causes for a chosen plant:
 * under = thirst, over = too much water, lowlight, sun, dry (air), cold, pests, natural */
const SYMPTOMS = [
  {
    key: 'yellow', label: 'Yellow leaves',
    causes: [
      { title: 'Too much water', tags: ['over'], tell: 'Soil still feels damp days after watering. Several leaves yellow at once, often soft. The pot may feel heavy.', fix: 'Let the soil dry out more before watering again. Make sure the pot has a drainage hole and never sits in water.' },
      { title: 'Old leaves retiring', tags: ['natural'], tell: 'Only one or two of the lowest, oldest leaves turn yellow while new growth looks healthy.', fix: 'Nothing to fix. Pull the leaf off gently once it is fully yellow.' },
      { title: 'Too dry for too long', tags: ['under'], tell: 'Soil is bone-dry and pulling away from the pot edge. Leaves are yellow and crispy, not soft.', fix: 'Water thoroughly until it drains out the bottom. Check the soil a little sooner next time.' },
      { title: 'Not enough light', tags: ['lowlight'], tell: 'Yellowing is slow and spread out, growth is sparse, and the plant is far from a window.', fix: 'Move it closer to a window, out of harsh direct sun unless it likes sun.' },
      { title: 'Hungry plant', tags: ['natural'], tell: 'Older leaves turn pale evenly and it has not been fed for months in the growing season.', fix: 'Feed with a balanced houseplant fertiliser at half strength in spring and summer.' }
    ]
  },
  {
    key: 'tips', label: 'Brown crispy tips',
    causes: [
      { title: 'Dry air', tags: ['dry'], tell: 'Just the tips and edges are brown. Worse in winter with the heating on. Common in calatheas and ferns.', fix: 'Group plants together, use a pebble tray with water, or move it away from radiators.' },
      { title: 'Uneven watering', tags: ['under'], tell: 'The soil sometimes gets completely dry between waterings.', fix: 'Water a little sooner. Soak the whole root ball each time rather than giving small sips.' },
      { title: 'Tap water or fertiliser salts', tags: ['natural'], tell: 'White crust on the soil or pot. Spider plants, dracaenas and calatheas are sensitive.', fix: 'Use filtered or rain water. Flush the soil with plenty of water every few months. Feed less.' },
      { title: 'Too much direct sun', tags: ['sun'], tell: 'Brown, papery patches on the leaves facing the window.', fix: 'Move it back from the glass or filter the light with a sheer curtain.' }
    ]
  },
  {
    key: 'droop', label: 'Drooping', opposite: true,
    causes: [
      { title: 'Thirsty', tags: ['under'], tell: 'Soil is dry several centimetres down and the pot feels light. Leaves are limp but not mushy.', fix: 'Water thoroughly. It should perk up within a few hours to a day.' },
      { title: 'Overwatered (roots struggling)', tags: ['over'], tell: 'Soil is wet, yet the plant still droops. Stems may be soft or the soil smells sour.', fix: 'Stop watering. Let it dry out. If stems are mushy, check the roots (see "Mushy stem").' },
      { title: 'Shock from a move or cold', tags: ['cold'], tell: 'It drooped right after being moved, repotted, or sitting near a cold window or door.', fix: 'Keep it somewhere warm and stable, out of draughts. Give it a week or two to settle.' }
    ]
  },
  {
    key: 'mushy', label: 'Mushy stem',
    causes: [
      { title: 'Root or stem rot from overwatering', tags: ['over'], tell: 'Stem base is soft, dark, or smells bad. Soil stays wet. Roots are brown and mushy instead of firm and pale.', fix: 'Take it out of the pot. Cut away mushy roots and stems with clean scissors. Repot in fresh, dry mix and water lightly. If most of it is rotten, save a healthy cutting.' },
      { title: 'Cold and wet together', tags: ['cold', 'over'], tell: 'Happened in winter, near a cold window, after watering.', fix: 'Move it somewhere warmer and water much less until spring.' }
    ]
  },
  {
    key: 'leggy', label: 'Leggy growth',
    causes: [
      { title: 'Not enough light', tags: ['lowlight'], tell: 'Long bare stems with big gaps between small leaves, all leaning towards the window.', fix: 'Move it to a brighter spot. Turn the pot a quarter turn every week or two.' },
      { title: 'Needs a trim', tags: ['natural'], tell: 'Healthy leaves but long, straggly stems.', fix: 'Trim stems just above a leaf node. Many plants (pothos, philodendron, basil) grow bushier after a cut.' }
    ]
  },
  {
    key: 'webbing', label: 'White spots or webbing',
    causes: [
      { title: 'Spider mites', tags: ['pests', 'dry'], tell: 'Fine webbing between leaves and stems, tiny pale speckles on leaves. Worse in dry, warm air.', fix: 'Isolate the plant. Rinse leaves (especially undersides) in the shower, then wipe with mild soapy water weekly for a few weeks.' },
      { title: 'Mealybugs', tags: ['pests'], tell: 'White cottony blobs in leaf joints and under leaves.', fix: 'Isolate the plant. Dab each bug with a cotton bud dipped in rubbing alcohol. Repeat weekly.' },
      { title: 'Powdery mildew', tags: ['natural'], tell: 'Flat white powder on top of leaves that smudges when rubbed.', fix: 'Remove the worst leaves, improve air flow, and avoid wetting the leaves.' },
      { title: 'Hard-water marks', tags: ['natural'], tell: 'White chalky spots that wipe off and only appear where water or mist landed.', fix: 'Harmless. Wipe with a damp cloth and use filtered water for misting.' }
    ]
  },
  {
    key: 'drop', label: 'Leaf drop',
    causes: [
      { title: 'Sudden change', tags: ['cold'], tell: 'Leaves fell after a move, a repot, or a cold draught. Fiddle leaf figs are famous for this.', fix: 'Keep it in one bright, warm spot away from doors and radiators. It should settle in a few weeks.' },
      { title: 'Too much water', tags: ['over'], tell: 'Leaves yellow first and then drop. Soil stays damp.', fix: 'Let the soil dry out more between waterings.' },
      { title: 'Too little water', tags: ['under'], tell: 'Leaves go crispy or wrinkled before dropping. Soil is very dry.', fix: 'Water thoroughly and check the soil a bit sooner next time.' },
      { title: 'Not enough light', tags: ['lowlight'], tell: 'Lower leaves drop slowly over weeks, mostly in winter.', fix: 'Move it closer to a window.' }
    ]
  },
  {
    key: 'nogrowth', label: 'No new growth',
    causes: [
      { title: 'Winter rest', tags: ['natural'], tell: 'It is autumn or winter and the plant otherwise looks fine.', fix: 'Totally normal. Water less and skip feeding until spring.' },
      { title: 'Not enough light', tags: ['lowlight'], tell: 'Far from a window, or the window faces a wall or north (south in the southern hemisphere).', fix: 'Give it more light. This is the most common reason plants stall.' },
      { title: 'Root-bound or hungry', tags: ['natural'], tell: 'Roots poke out of the drainage holes or circle the pot. Not fed for a long time.', fix: 'Repot into a pot 2–5 cm (1–2 in) wider in spring, or feed during the growing season.' }
    ]
  }
];
