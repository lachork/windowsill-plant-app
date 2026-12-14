/* Windowsill care library + plant doctor data.
 * Intervals are deliberately conservative starting points (under-watering is
 * easier to fix than root rot). Pet safety follows the ASPCA toxic / non-toxic
 * plant lists (checked 2026-12-13); where ASPCA has no entry the status is 'unknown' and the app says
 * "treat as toxic".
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
    tip: 'Water when the top few centimeters are dry. Rain or filtered water helps the tips.'
  },
  {
    key: 'fiddle-leaf-fig', name: 'Fiddle leaf fig', botanical: 'Ficus lyrata', shape: 'round',
    waterEveryDays: 9, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright light, some gentle direct sun is good. Hates being moved.',
    humidity: 'Medium humidity.',
    temperature: '18–30 °C (65–85 °F). No cold drafts.',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Dropping leaves after a move or draft', 'Brown spots from overwatering', 'Leaning toward the window'],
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
    problems: ['Crispy brown fronds in dry air', 'Shedding leaflets when the soil dries out', 'Gray, limp fronds when overwatered'],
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
    lightText: 'Low to medium indirect light; colorful types like more.',
    humidity: 'Average humidity is fine.',
    temperature: '18–27 °C (65–80 °F). Dislikes cold.',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Yellow leaves from overwatering', 'Brown patches from cold drafts', 'Faded color in low light'],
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
    lightText: 'Bright indirect light. Needs long nights in fall to flower.',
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

/* ---------- v1.4: ~100 more species, built from shared care templates ----------
 * Row: [key, name, botanical, group, waterEveryDays, feedEveryDays, light, cats, dogs, aliases, botanicalSynonyms, petNote?, tip?]
 * cats/dogs: 's' safe, 't' toxic, 'u' unknown (not on the ASPCA lists: treat as toxic).
 * Intervals are conservative starting points; the app tells people to check the soil first. */
const CARE_GROUPS = {
  vine: { shape: 'trail', lightText: 'Medium to bright indirect light. Copes with lower light but grows slowly and loses variegation.', humidity: 'Average room humidity is fine.', temperature: '16–30 °C (60–85 °F)',
    problems: ['Yellow leaves from soggy soil', 'Long bare vines in low light', 'Crispy edges when left bone-dry'], tip: 'Water when the top half of the soil is dry. Trim long vines to keep it full.', amount: 'Water slowly until it runs out of the bottom, then empty the saucer.' },
  aroid: { shape: 'fan', lightText: 'Bright indirect light. No harsh midday sun.', humidity: 'Likes above-average humidity; average is usually fine.', temperature: '16–30 °C (60–85 °F). Keep away from cold drafts.',
    problems: ['Yellow lower leaves from overwatering', 'Brown tips in very dry air', 'Small new leaves in low light'], tip: 'Water when the top third of the soil is dry. Wipe the big leaves now and then.', amount: 'Water thoroughly until it drains, then empty the saucer.' },
  alocasia: { shape: 'fan', lightText: 'Bright indirect light.', humidity: 'Likes high humidity. Group plants or use a pebble tray.', temperature: '18–30 °C (65–85 °F). Sulks below 15 °C (60 °F).',
    problems: ['Drops leaves in winter or after a move (often regrows)', 'Spider mites in dry air', 'Root rot from cold, wet soil'], tip: 'Let the top few centimeters (an inch) dry, then water. Water less in winter; it may rest.', amount: 'Water thoroughly, then empty the saucer. Never let it sit in water.' },
  prayer: { shape: 'round', lightText: 'Medium indirect light. Direct sun fades and burns the patterned leaves.', humidity: 'Likes high humidity. Crispy edges mean the air is too dry.', temperature: '18–27 °C (65–80 °F)',
    problems: ['Crispy brown edges from dry air or hard tap water', 'Curling leaves when thirsty', 'Yellowing from soggy soil'], tip: 'Keep the soil lightly moist, never soggy. Filtered or rain water helps.', amount: 'Water until it drains; keep the soil lightly moist.' },
  fern: { shape: 'spiky', lightText: 'Medium indirect light. No direct sun.', humidity: 'Likes high humidity. A bathroom with a window is ideal.', temperature: '16–24 °C (60–75 °F)',
    problems: ['Crispy fronds when the soil dries out', 'Brown tips in dry air', 'Shedding leaflets after a move'], tip: 'Do not let it dry out completely. Check the soil often in summer.', amount: 'Water until it drains; keep the soil evenly moist.' },
  palm: { shape: 'spiky', lightText: 'Bright indirect light; tolerates medium light.', humidity: 'Average humidity is fine; brown tips mean dry air.', temperature: '16–29 °C (60–85 °F)',
    problems: ['Brown leaf tips from dry air or salty water', 'Spider mites in dry rooms', 'Yellow fronds from overwatering'], tip: 'Water when the top third of the soil is dry. Trim only fully brown fronds.', amount: 'Water thoroughly until it drains, then empty the saucer.' },
  cane: { shape: 'tall', lightText: 'Medium to bright indirect light. Tolerates lower light.', humidity: 'Average room humidity is fine.', temperature: '16–29 °C (60–85 °F)',
    problems: ['Brown tips from fluoride or dry air', 'Yellow lower leaves from overwatering', 'Leaning toward the window'], tip: 'Let the top half of the soil dry. It prefers being a little dry to being wet.', amount: 'Water until it drains, then empty the saucer.' },
  ficus: { shape: 'round', lightText: 'Bright indirect light, some gentle sun. Dislikes being moved.', humidity: 'Average humidity is fine.', temperature: '16–29 °C (60–85 °F). No cold drafts.',
    problems: ['Drops leaves after a move or a draft', 'Brown spots from overwatering', 'Leggy in low light'], tip: 'Water when the top few centimeters (an inch) are dry. Keep it in one spot.', amount: 'Water thoroughly until it drains, then empty the saucer.' },
  hoya: { shape: 'trail', lightText: 'Bright indirect light; some morning sun helps it flower.', humidity: 'Average humidity is fine.', temperature: '16–29 °C (60–85 °F)',
    problems: ['Soft yellow leaves from overwatering', 'No flowers in low light', 'Mealybugs on stems'], tip: 'Let the soil dry almost completely. Do not cut off old flower spurs: it flowers there again.', amount: 'Water thoroughly once the soil is nearly dry, then let it drain.' },
  peperomia: { shape: 'round', lightText: 'Medium to bright indirect light.', humidity: 'Average humidity is fine.', temperature: '16–27 °C (60–80 °F)',
    problems: ['Mushy stems from overwatering', 'Dropping leaves when cold', 'Faded leaves in strong sun'], tip: 'Its thick leaves store water. Let the soil dry well between drinks.', amount: 'A moderate drink once the soil is mostly dry; let it drain.' },
  small: { shape: 'round', lightText: 'Medium to bright indirect light.', humidity: 'Likes above-average humidity.', temperature: '16–27 °C (60–80 °F)',
    problems: ['Collapses when the soil dries out (usually recovers after watering)', 'Leggy in low light', 'Yellow leaves from soggy soil'], tip: 'Keep the soil lightly moist. Pinch the tips to keep it bushy.', amount: 'Water until it drains; keep the soil lightly moist.' },
  flowering: { shape: 'round', lightText: 'Bright indirect light for flowers.', humidity: 'Average humidity is fine.', temperature: '16–24 °C (60–75 °F)',
    problems: ['Few flowers in low light', 'Flowers drop when moved or too warm', 'Yellow leaves from overwatering'], tip: 'Water when the top of the soil is dry. Remove faded flowers.', amount: 'Water at the soil, not over the flowers, until it drains.' },
  bromeliad: { shape: 'spiky', lightText: 'Bright indirect light.', humidity: 'Likes above-average humidity.', temperature: '16–27 °C (60–80 °F)',
    problems: ['Rot from soggy soil', 'Mother plant fades after flowering (normal: keep the pups)', 'Brown tips in dry air'], tip: 'Keep the soil barely moist. Rain or filtered water is best.', amount: 'A small drink to the soil; keep it barely moist.' },
  begonia: { shape: 'round', lightText: 'Bright indirect light. No direct midday sun.', humidity: 'Likes above-average humidity, but keep water off the leaves.', temperature: '16–24 °C (60–75 °F)',
    problems: ['Powdery mildew on leaves', 'Stem rot from soggy soil', 'Crispy edges in dry air'], tip: 'Let the top of the soil dry. Water the soil, not the leaves.', amount: 'Water the soil until it drains; keep leaves dry.' },
  succulent: { shape: 'round', lightText: 'Bright light with some direct sun.', humidity: 'Dry air is fine.', temperature: '10–30 °C (50–85 °F)',
    problems: ['Mushy, see-through leaves from overwatering', 'Stretched, pale growth in low light', 'Wrinkled leaves when very thirsty'], tip: 'Water only when the soil is completely dry. Much less in winter.', amount: 'Soak the soil once it is fully dry, then let it drain completely.' },
  trailsucc: { shape: 'trail', lightText: 'Bright indirect light with some gentle sun.', humidity: 'Dry air is fine.', temperature: '13–27 °C (55–80 °F)',
    problems: ['Shriveling strands from rot at the base (overwatering)', 'Sparse growth in low light', 'Wrinkled leaves when very thirsty'], tip: 'Let the soil dry fully. Water from the bottom if the strands cover the soil.', amount: 'A moderate soak once the soil is fully dry; let it drain.' },
  cactus: { shape: 'tall', lightText: 'As much light as possible, including direct sun.', humidity: 'Dry air is fine.', temperature: '10–32 °C (50–90 °F). Cooler and drier in winter.',
    problems: ['Soft, dark base from overwatering', 'Thin, pale growth in low light', 'Sunburn if moved into strong sun suddenly'], tip: 'Water only when bone-dry. In winter, water about once a month or not at all.', amount: 'A thorough soak when bone-dry, then let it drain completely.' },
  herb: { shape: 'round', lightText: 'Direct sun: a sunny window with at least 6 hours of light.', humidity: 'Average humidity is fine.', temperature: '15–27 °C (60–80 °F)',
    problems: ['Leggy, pale growth without enough sun', 'Wilting when the small pot dries out', 'Aphids on soft tips'], tip: 'Pinch off the tips often so it grows bushy. Small pots dry out fast.', amount: 'Water until it drains whenever the top of the soil is dry.' },
  patio: { shape: 'round', lightText: 'Full sun to part sun outdoors; a sunny window indoors.', humidity: 'Outdoor air is fine.', temperature: 'Bring inside below about 10 °C (50 °F).',
    problems: ['Wilting on hot days (pots dry fast)', 'Few flowers without enough sun', 'Yellow leaves from waterlogged pots'], tip: 'In hot weather check the soil every day: outdoor pots can dry out in a day.', amount: 'Water deeply until it drains; in summer, check daily.' }
};
const MORE_SPECIES = [
  // Pothos, philodendron and other vines
  ['marble-queen-pothos', 'Marble Queen pothos', "Epipremnum aureum 'Marble Queen'", 'vine', 9, 30, 'bright indirect', 't', 't', ['marble queen', 'variegated pothos'], []],
  ['neon-pothos', 'Neon pothos', "Epipremnum aureum 'Neon'", 'vine', 9, 30, 'medium', 't', 't', ['neon', 'lime pothos'], []],
  ['njoy-pothos', "N'Joy pothos", "Epipremnum aureum 'N'Joy'", 'vine', 9, 30, 'bright indirect', 't', 't', ['njoy', 'n joy pothos'], []],
  ['manjula-pothos', 'Manjula pothos', "Epipremnum aureum 'Manjula'", 'vine', 9, 30, 'bright indirect', 't', 't', ['manjula', 'happy leaf pothos'], []],
  ['cebu-blue-pothos', 'Cebu Blue pothos', "Epipremnum pinnatum 'Cebu Blue'", 'vine', 9, 30, 'bright indirect', 't', 't', ['cebu blue', 'dragon tail plant'], ['Epipremnum pinnatum']],
  ['satin-pothos', 'Satin pothos', 'Scindapsus pictus', 'vine', 10, 30, 'medium', 'u', 'u', ['silver pothos', 'silver philodendron', 'scindapsus'], ['Scindapsus pictus var. argyraeus'], 'Not on the ASPCA lists. Its relatives (pothos, philodendron) are toxic, so keep it away from pets.'],
  ['philodendron-brasil', 'Philodendron Brasil', "Philodendron hederaceum 'Brasil'", 'vine', 9, 30, 'medium', 't', 't', ['brasil philodendron', 'variegated heartleaf'], ['Philodendron scandens']],
  ['philodendron-micans', 'Velvet philodendron', "Philodendron hederaceum 'Micans'", 'vine', 9, 30, 'medium', 't', 't', ['philodendron micans', 'micans'], ['Philodendron micans', 'Philodendron hederaceum var. hederaceum']],
  ['monstera-adansonii', 'Swiss cheese vine', 'Monstera adansonii', 'vine', 8, 30, 'bright indirect', 't', 't', ['monkey mask', 'adansonii', 'five holes plant'], ['Monstera friedrichsthalii'], 'Like monstera, it contains calcium oxalate crystals.'],
  ['mini-monstera', 'Mini monstera', 'Rhaphidophora tetrasperma', 'vine', 8, 30, 'bright indirect', 'u', 'u', ['ginny philodendron', 'rhaphidophora'], ['Monstera minima'], 'Not on the ASPCA lists. It is an aroid like monstera, so treat it as toxic.'],
  ['arrowhead-plant', 'Arrowhead plant', 'Syngonium podophyllum', 'vine', 8, 30, 'medium', 't', 't', ['arrowhead vine', 'nephthytis', 'goosefoot', 'syngonium'], []],
  ['tradescantia-zebrina', 'Wandering dude', 'Tradescantia zebrina', 'small', 7, 30, 'bright indirect', 'u', 'u', ['inch plant', 'wandering jew', 'zebrina'], ['Zebrina pendula'], 'The sap can irritate skin and mouths.', 'Pinch back long stems; cuttings root easily in water.'],
  ['tradescantia-nanouk', 'Tradescantia Nanouk', "Tradescantia albiflora 'Nanouk'", 'small', 7, 30, 'bright indirect', 'u', 'u', ['nanouk', 'fantasy venice'], ['Tradescantia fluminensis'], 'The sap can irritate skin and mouths.'],
  ['grape-ivy', 'Grape ivy', 'Cissus rhombifolia', 'vine', 9, 30, 'medium', 's', 's', ['oakleaf ivy', 'venezuela treebine'], ['Cissus alata']],
  ['swedish-ivy', 'Swedish ivy', 'Plectranthus verticillatus', 'vine', 7, 30, 'bright indirect', 's', 's', ['creeping charlie', 'whorled plectranthus'], ['Plectranthus australis', 'Plectranthus oertendahlii']],
  ['creeping-fig', 'Creeping fig', 'Ficus pumila', 'vine', 6, 30, 'medium', 't', 't', ['climbing fig', 'fig ivy'], ['Ficus repens'], null, 'Keep the soil lightly moist: its thin leaves crisp up fast when dry.'],
  ['string-of-hearts', 'String of hearts', 'Ceropegia woodii', 'trailsucc', 12, 45, 'bright indirect', 's', 's', ['rosary vine', 'chain of hearts', 'sweetheart vine'], ['Ceropegia linearis subsp. woodii']],
  ['string-of-bananas', 'String of bananas', 'Curio radicans', 'trailsucc', 14, 60, 'bright indirect', 'u', 'u', ['banana vine', 'fishhooks senecio'], ['Senecio radicans'], 'Not on the ASPCA lists by this name; Senecio plants are known to be toxic.'],
  ['string-of-dolphins', 'String of dolphins', 'Curio × peregrinus', 'trailsucc', 14, 60, 'bright indirect', 'u', 'u', ['dolphin plant', 'flying dolphins'], ['Senecio peregrinus', 'Senecio × peregrinus'], 'Not on the ASPCA lists by this name; Senecio plants are known to be toxic.'],
  ['burros-tail', "Burro's tail", 'Sedum morganianum', 'trailsucc', 14, 60, 'bright indirect', 's', 's', ['donkey tail', 'lamb’s tail'], ['Sedum burrito']],
  // Hoyas
  ['hoya-carnosa', 'Wax plant', 'Hoya carnosa', 'hoya', 12, 30, 'bright indirect', 's', 's', ['hoya', 'porcelain flower', 'wax flower'], []],
  ['hoya-krimson-queen', 'Hoya Krimson Queen', "Hoya carnosa 'Krimson Queen'", 'hoya', 12, 30, 'bright indirect', 's', 's', ['krimson queen', 'tricolor hoya'], []],
  ['hoya-kerrii', 'Sweetheart hoya', 'Hoya kerrii', 'hoya', 14, 45, 'bright indirect', 'u', 'u', ['heart hoya', 'valentine hoya', 'lucky heart'], [], 'Not on the ASPCA lists (Hoya carnosa is listed as non-toxic).'],
  ['hoya-pubicalyx', 'Hoya pubicalyx', 'Hoya pubicalyx', 'hoya', 12, 30, 'bright indirect', 'u', 'u', ['pink silver hoya'], [], 'Not on the ASPCA lists (Hoya carnosa is listed as non-toxic).'],
  // Upright aroids
  ['philodendron-birkin', 'Philodendron Birkin', "Philodendron 'Birkin'", 'aroid', 9, 30, 'bright indirect', 't', 't', ['birkin'], []],
  ['pink-princess', 'Pink Princess philodendron', "Philodendron erubescens 'Pink Princess'", 'aroid', 9, 30, 'bright indirect', 't', 't', ['pink princess', 'blushing philodendron'], ['Philodendron erubescens']],
  ['philodendron-xanadu', 'Philodendron Xanadu', 'Thaumatophyllum xanadu', 'aroid', 9, 30, 'bright indirect', 't', 't', ['xanadu', 'winterbourn'], ['Philodendron xanadu']],
  ['tree-philodendron', 'Tree philodendron', 'Thaumatophyllum bipinnatifidum', 'aroid', 9, 30, 'bright indirect', 't', 't', ['split-leaf philodendron', 'lacy tree philodendron', 'selloum', 'hope philodendron'], ['Philodendron bipinnatifidum', 'Philodendron selloum']],
  ['philodendron-prince-of-orange', 'Philodendron Prince of Orange', "Philodendron 'Prince of Orange'", 'aroid', 9, 30, 'bright indirect', 't', 't', ['prince of orange'], []],
  ['philodendron-gloriosum', 'Philodendron gloriosum', 'Philodendron gloriosum', 'aroid', 8, 30, 'bright indirect', 't', 't', ['velvet philodendron gloriosum'], []],
  ['anthurium', 'Anthurium', 'Anthurium andraeanum', 'aroid', 8, 30, 'bright indirect', 't', 't', ['flamingo flower', 'flamingo lily', 'laceleaf', 'painter’s palette'], ['Anthurium × andraeanum']],
  ['anthurium-clarinervium', 'Velvet cardboard anthurium', 'Anthurium clarinervium', 'aroid', 8, 30, 'bright indirect', 'u', 'u', ['clarinervium', 'heart anthurium'], [], 'Not on the ASPCA lists by this name; anthuriums are toxic, so keep it away from pets.'],
  ['dumb-cane', 'Dumb cane', 'Dieffenbachia seguine', 'aroid', 9, 30, 'medium', 't', 't', ['dieffenbachia', 'leopard lily'], ['Dieffenbachia picta', 'Dieffenbachia amoena', 'Dieffenbachia maculata']],
  ['zz-raven', 'Raven ZZ plant', "Zamioculcas zamiifolia 'Raven'", 'aroid', 18, 60, 'low', 'u', 'u', ['black zz', 'raven'], [], 'Not on the ASPCA list, but like the ZZ plant it contains calcium oxalate crystals.', 'Its potato-like roots store water. When in doubt, wait another week.'],
  ['aglaonema-red', 'Red aglaonema', "Aglaonema 'Siam Aurora'", 'aroid', 10, 45, 'medium', 'u', 'u', ['red chinese evergreen', 'siam aurora', 'pink aglaonema'], [], 'Not on the ASPCA list by this name; Chinese evergreen (Aglaonema modestum) is toxic.'],
  ['alocasia-polly', 'Alocasia Polly', "Alocasia × amazonica 'Polly'", 'alocasia', 8, 30, 'bright indirect', 't', 't', ['african mask', 'amazonian elephant ear', 'kris plant'], ['Alocasia amazonica', 'Alocasia sanderiana']],
  ['alocasia-zebrina', 'Alocasia Zebrina', 'Alocasia zebrina', 'alocasia', 8, 30, 'bright indirect', 't', 't', ['zebra alocasia', 'tiger elephant ear'], []],
  ['alocasia-frydek', 'Alocasia Frydek', "Alocasia micholitziana 'Frydek'", 'alocasia', 8, 30, 'bright indirect', 't', 't', ['green velvet alocasia', 'frydek'], ['Alocasia micholitziana']],
  ['upright-elephant-ear', 'Upright elephant ear', 'Alocasia odora', 'alocasia', 7, 30, 'bright indirect', 't', 't', ['night-scented lily', 'giant upright elephant ear'], []],
  ['elephant-ear', 'Elephant ear (taro)', 'Colocasia esculenta', 'alocasia', 5, 21, 'bright indirect', 't', 't', ['taro', 'elephant ear', 'black magic'], [], null, 'Thirsty: keep the soil evenly moist while it grows.'],
  ['caladium', 'Caladium', 'Caladium bicolor', 'alocasia', 6, 30, 'bright indirect', 't', 't', ['angel wings', 'heart of jesus', 'elephant ear'], ['Caladium × hortulanum', 'Caladium hortulanum'], null, 'Dies back in fall: stop watering, store the bulb dry, restart in spring.'],
  // Dracaenas, yucca, trees
  ['corn-plant', 'Corn plant', 'Dracaena fragrans', 'cane', 12, 45, 'medium', 't', 't', ['mass cane', 'happy plant', 'dracaena massangeana'], ['Dracaena deremensis']],
  ['dragon-tree', 'Dragon tree', 'Dracaena marginata', 'cane', 12, 45, 'medium', 't', 't', ['madagascar dragon tree', 'red-edged dracaena'], ['Dracaena reflexa var. angustifolia']],
  ['dracaena-janet-craig', 'Dracaena Janet Craig', "Dracaena fragrans 'Janet Craig'", 'cane', 12, 45, 'low', 't', 't', ['janet craig'], []],
  ['dracaena-lemon-lime', 'Dracaena Lemon Lime', "Dracaena fragrans 'Lemon Lime'", 'cane', 12, 45, 'medium', 't', 't', ['lemon lime dracaena', 'warneckii'], []],
  ['lucky-bamboo', 'Lucky bamboo', 'Dracaena sanderiana', 'cane', 7, 60, 'medium', 't', 't', ['ribbon plant', 'friendship bamboo'], ['Dracaena braunii'], null, 'In water: top up weekly and change the water every two weeks. In soil: keep it lightly moist.'],
  ['song-of-india', 'Song of India', 'Dracaena reflexa', 'cane', 10, 45, 'bright indirect', 't', 't', ['pleomele'], ['Pleomele reflexa']],
  ['ti-plant', 'Ti plant', 'Cordyline fruticosa', 'cane', 8, 30, 'bright indirect', 't', 't', ['good luck plant', 'cordyline', 'hawaiian ti'], ['Cordyline terminalis']],
  ['cylindrical-snake-plant', 'Cylindrical snake plant', 'Dracaena angolensis', 'succulent', 21, 60, 'medium', 't', 't', ['african spear', 'spear sansevieria', 'sansevieria cylindrica'], ['Sansevieria cylindrica']],
  ['snake-plant-laurentii', 'Snake plant Laurentii', "Dracaena trifasciata 'Laurentii'", 'succulent', 18, 60, 'medium', 't', 't', ['laurentii', 'mother-in-law’s tongue'], ['Sansevieria trifasciata']],
  ['spineless-yucca', 'Spineless yucca', 'Yucca gigantea', 'cane', 14, 45, 'bright indirect', 't', 't', ['yucca cane', 'giant yucca'], ['Yucca elephantipes', 'Yucca guatemalensis']],
  ['ponytail-palm', 'Ponytail palm', 'Beaucarnea recurvata', 'succulent', 18, 60, 'bright indirect', 's', 's', ['elephant foot tree', 'bottle palm'], ['Nolina recurvata']],
  ['weeping-fig', 'Weeping fig', 'Ficus benjamina', 'ficus', 9, 30, 'bright indirect', 't', 't', ['benjamin fig', 'ficus tree'], []],
  ['ficus-audrey', 'Ficus Audrey', 'Ficus benghalensis', 'ficus', 9, 30, 'bright indirect', 'u', 'u', ['banyan fig', 'audrey'], [], 'Not on the ASPCA lists by this name; other ficus are toxic.'],
  ['ginseng-ficus', 'Ginseng ficus', 'Ficus microcarpa', 'ficus', 7, 30, 'bright indirect', 'u', 'u', ['chinese banyan', 'indian laurel', 'bonsai ficus'], ['Ficus retusa', 'Ficus nitida'], 'Not on the ASPCA lists by this name; other ficus are toxic.'],
  ['ficus-alii', 'Ficus Alii', 'Ficus maclellandii', 'ficus', 9, 30, 'bright indirect', 'u', 'u', ['banana leaf fig', 'alii fig'], ['Ficus binnendijkii'], 'Not on the ASPCA lists by this name; other ficus are toxic.'],
  ['umbrella-tree', 'Umbrella tree', 'Heptapleurum arboricola', 'ficus', 10, 30, 'bright indirect', 't', 't', ['schefflera', 'dwarf umbrella tree', 'octopus tree'], ['Schefflera arboricola', 'Schefflera actinophylla']],
  ['money-tree', 'Money tree', 'Pachira aquatica', 'ficus', 10, 30, 'bright indirect', 's', 's', ['guiana chestnut', 'malabar chestnut', 'pachira'], ['Pachira glabra']],
  ['croton', 'Croton', 'Codiaeum variegatum', 'ficus', 7, 30, 'bright indirect', 't', 't', ['garden croton', 'joseph’s coat'], ['Codiaeum variegatum var. pictum'], null, 'Needs bright light for its colors. Keep the soil lightly moist.'],
  ['norfolk-island-pine', 'Norfolk Island pine', 'Araucaria heterophylla', 'palm', 9, 45, 'bright indirect', 't', 't', ['norfolk pine', 'house pine'], ['Araucaria excelsa']],
  // Prayer plants
  ['calathea-orbifolia', 'Calathea orbifolia', 'Goeppertia orbifolia', 'prayer', 7, 30, 'medium', 's', 's', ['orbifolia', 'round-leaf calathea'], ['Calathea orbifolia']],
  ['calathea-medallion', 'Calathea Medallion', "Goeppertia veitchiana 'Medallion'", 'prayer', 7, 30, 'medium', 's', 's', ['medallion', 'rose-painted calathea'], ['Calathea veitchiana', 'Calathea roseopicta', 'Goeppertia roseopicta']],
  ['rattlesnake-plant', 'Rattlesnake plant', 'Goeppertia insignis', 'prayer', 7, 30, 'medium', 's', 's', ['calathea lancifolia'], ['Calathea lancifolia', 'Calathea insignis']],
  ['prayer-plant', 'Prayer plant', 'Maranta leuconeura', 'prayer', 7, 30, 'medium', 's', 's', ['maranta', 'herringbone plant', 'red prayer plant', 'ten commandments'], ['Maranta leuconeura var. erythroneura', 'Maranta leuconeura var. kerchoveana']],
  ['stromanthe-triostar', 'Stromanthe Triostar', "Stromanthe thalia 'Triostar'", 'prayer', 7, 30, 'bright indirect', 's', 's', ['triostar', 'stromanthe'], ['Stromanthe sanguinea']],
  ['never-never-plant', 'Never never plant', 'Ctenanthe burle-marxii', 'prayer', 7, 30, 'medium', 's', 's', ['fishbone prayer plant', 'ctenanthe'], ['Ctenanthe oppenheimiana']],
  // Ferns
  ['maidenhair-fern', 'Maidenhair fern', 'Adiantum raddianum', 'fern', 4, 45, 'medium', 's', 's', ['delta maidenhair', 'maidenhair'], ['Adiantum capillus-veneris'], null, 'Never let it dry out: crispy fronds do not recover, but new ones grow back.'],
  ['birds-nest-fern', "Bird's nest fern", 'Asplenium nidus', 'fern', 6, 45, 'medium', 's', 's', ['crissie fern', 'asplenium'], ['Asplenium antiquum']],
  ['staghorn-fern', 'Staghorn fern', 'Platycerium bifurcatum', 'fern', 7, 60, 'bright indirect', 's', 's', ['elkhorn fern', 'platycerium'], []],
  ['kimberly-queen-fern', 'Kimberly Queen fern', 'Nephrolepis obliterata', 'fern', 5, 45, 'medium', 's', 's', ['australian sword fern', 'kimberly fern'], []],
  ['blue-star-fern', 'Blue star fern', 'Phlebodium aureum', 'fern', 6, 45, 'medium', 's', 's', ['golden polypody', 'rabbit’s foot fern (blue)'], ['Polypodium aureum']],
  ['rabbits-foot-fern', "Rabbit's foot fern", 'Davallia fejeensis', 'fern', 6, 45, 'medium', 's', 's', ['davallia', 'deer’s foot fern'], ['Davallia solida var. fejeensis']],
  ['button-fern', 'Button fern', 'Pellaea rotundifolia', 'fern', 7, 45, 'medium', 's', 's', ['round-leaf fern', 'pellaea'], []],
  ['asparagus-fern', 'Asparagus fern', 'Asparagus aethiopicus', 'fern', 6, 30, 'bright indirect', 't', 't', ['sprengeri fern', 'emerald fern', 'lace fern', 'plumosa fern'], ['Asparagus densiflorus', 'Asparagus setaceus', 'Asparagus plumosus'], 'Not a true fern. The berries and sap are toxic.'],
  // Palms
  ['areca-palm', 'Areca palm', 'Dypsis lutescens', 'palm', 8, 45, 'bright indirect', 's', 's', ['butterfly palm', 'golden cane palm', 'bamboo palm'], ['Chrysalidocarpus lutescens']],
  ['parlor-palm', 'Parlor palm', 'Chamaedorea elegans', 'palm', 9, 45, 'medium', 's', 's', ['neanthe bella', 'good luck palm'], ['Neanthe bella']],
  ['kentia-palm', 'Kentia palm', 'Howea forsteriana', 'palm', 10, 45, 'medium', 's', 's', ['thatch palm', 'paradise palm', 'howea'], ['Kentia forsteriana']],
  ['majesty-palm', 'Majesty palm', 'Ravenea rivularis', 'palm', 6, 30, 'bright indirect', 'u', 'u', ['majestic palm', 'ravenea'], [], 'Not on the ASPCA lists. Many palms are safe, but treat it as toxic to be careful.', 'Thirstier than most palms: keep the soil lightly moist.'],
  ['lady-palm', 'Lady palm', 'Rhapis excelsa', 'palm', 9, 45, 'medium', 's', 's', ['bamboo palm', 'broadleaf lady palm'], []],
  ['sago-palm', 'Sago palm', 'Cycas revoluta', 'palm', 14, 60, 'bright indirect', 't', 't', ['king sago', 'japanese sago', 'cycad'], [], 'Very toxic: every part, especially the seeds, can be fatal to pets. Keep well out of reach.', 'Not a true palm. Let the soil dry well between drinks.'],
  // Peperomia, pilea and other small leafy plants
  ['watermelon-peperomia', 'Watermelon peperomia', 'Peperomia argyreia', 'peperomia', 10, 45, 'medium', 's', 's', ['watermelon plant'], ['Peperomia sandersii']],
  ['baby-rubber-plant', 'Baby rubber plant', 'Peperomia obtusifolia', 'peperomia', 12, 45, 'medium', 's', 's', ['american rubber plant', 'pepper face'], []],
  ['ripple-peperomia', 'Ripple peperomia', 'Peperomia caperata', 'peperomia', 10, 45, 'medium', 's', 's', ['emerald ripple', 'radiator plant'], []],
  ['raindrop-peperomia', 'Raindrop peperomia', 'Peperomia polybotrya', 'peperomia', 12, 45, 'medium', 'u', 'u', ['coin-leaf peperomia', 'raindrop'], [], 'Not on the ASPCA lists by this name; the peperomias that are listed are non-toxic.'],
  ['string-of-turtles', 'String of turtles', 'Peperomia prostrata', 'peperomia', 10, 45, 'medium', 'u', 'u', ['turtle vine'], [], 'Not on the ASPCA lists by this name; the peperomias that are listed are non-toxic.'],
  ['chinese-money-plant', 'Chinese money plant', 'Pilea peperomioides', 'small', 9, 30, 'bright indirect', 'u', 'u', ['pancake plant', 'ufo plant', 'pilea', 'missionary plant'], [], 'Not on the ASPCA lists by this name; other Pilea are listed as non-toxic.', 'Turn the pot weekly so it grows straight. Let the top half of the soil dry.'],
  ['aluminum-plant', 'Aluminum plant', 'Pilea cadierei', 'small', 7, 30, 'medium', 's', 's', ['watermelon pilea'], []],
  ['friendship-plant', 'Friendship plant', 'Pilea involucrata', 'small', 6, 30, 'medium', 's', 's', ['moon valley pilea', 'panamiga'], []],
  ['polka-dot-plant', 'Polka dot plant', 'Hypoestes phyllostachya', 'small', 5, 30, 'bright indirect', 's', 's', ['freckle face', 'hypoestes'], ['Hypoestes sanguinolenta']],
  ['nerve-plant', 'Nerve plant', 'Fittonia albivenis', 'small', 5, 30, 'medium', 's', 's', ['fittonia', 'mosaic plant'], ['Fittonia verschaffeltii']],
  ['purple-waffle-plant', 'Purple waffle plant', 'Hemigraphis alternata', 'small', 5, 30, 'bright indirect', 's', 's', ['red ivy', 'red flame ivy'], ['Hemigraphis colorata', 'Strobilanthes alternata']],
  ['cast-iron-plant', 'Cast iron plant', 'Aspidistra elatior', 'cane', 14, 60, 'low', 's', 's', ['bar room plant', 'aspidistra'], [], null, 'Very forgiving. Let the top half of the soil dry; it copes with dim corners.'],
  ['purple-shamrock', 'Purple shamrock', 'Oxalis triangularis', 'small', 7, 30, 'bright indirect', 't', 't', ['false shamrock', 'love plant', 'oxalis'], ['Oxalis regnellii'], null, 'It may go dormant: if it wilts away, stop watering for a few weeks and it regrows.'],
  // Flowering plants
  ['african-violet', 'African violet', 'Streptocarpus ionanthus', 'flowering', 7, 21, 'bright indirect', 's', 's', ['saintpaulia', 'violet'], ['Saintpaulia ionantha'], null, 'Water from below or at the soil; cold water on the leaves leaves spots.'],
  ['kalanchoe', 'Kalanchoe', 'Kalanchoe blossfeldiana', 'succulent', 12, 30, 'bright indirect', 't', 't', ['flaming katy', 'florist kalanchoe', 'christmas kalanchoe'], []],
  ['cyclamen', 'Cyclamen', 'Cyclamen persicum', 'flowering', 6, 21, 'bright indirect', 't', 't', ['florist’s cyclamen', 'persian violet'], [], 'The tuber is the most toxic part.', 'Likes it cool. Water from below and never onto the crown.'],
  ['poinsettia', 'Poinsettia', 'Euphorbia pulcherrima', 'flowering', 7, 30, 'bright indirect', 't', 't', ['christmas star', 'lobster flower'], [], 'Mildly toxic: the sap irritates the mouth and stomach.'],
  ['amaryllis', 'Amaryllis', 'Hippeastrum', 'flowering', 7, 21, 'bright indirect', 't', 't', ['hippeastrum', 'knight’s star lily'], ['Hippeastrum hybridum', 'Amaryllis belladonna']],
  ['dendrobium-orchid', 'Dendrobium orchid', 'Dendrobium nobile', 'bromeliad', 7, 21, 'bright indirect', 's', 's', ['dendrobium', 'noble dendrobium'], ['Dendrobium phalaenopsis']],
  ['guzmania', 'Bromeliad (Guzmania)', 'Guzmania lingulata', 'bromeliad', 10, 45, 'bright indirect', 's', 's', ['bromeliad', 'scarlet star', 'guzmania'], []],
  ['urn-plant', 'Urn plant', 'Aechmea fasciata', 'bromeliad', 10, 45, 'bright indirect', 's', 's', ['silver vase', 'aechmea'], ['Billbergia rhodocyanea']],
  ['air-plant', 'Air plant', 'Tillandsia ionantha', 'bromeliad', 7, 30, 'bright indirect', 'u', 'u', ['tillandsia', 'air plant'], ['Tillandsia'], 'Not on the ASPCA lists. Generally considered harmless, but keep it out of reach.', 'No soil: soak it in water for 20 minutes every week or two, then shake and dry upside down.'],
  ['rex-begonia', 'Rex begonia', 'Begonia rex', 'begonia', 8, 30, 'medium', 't', 't', ['painted-leaf begonia', 'king begonia'], ['Begonia rex-cultorum']],
  ['angel-wing-begonia', 'Angel wing begonia', 'Begonia × corallina', 'begonia', 8, 30, 'bright indirect', 't', 't', ['cane begonia', 'angel wing'], ['Begonia coccinea']],
  ['polka-dot-begonia', 'Polka dot begonia', 'Begonia maculata', 'begonia', 8, 30, 'bright indirect', 't', 't', ['spotted begonia', 'maculata'], ['Begonia maculata var. wightii']],
  ['easter-cactus', 'Easter cactus', 'Schlumbergera gaertneri', 'bromeliad', 10, 30, 'bright indirect', 's', 's', ['spring cactus', 'whitsun cactus'], ['Hatiora gaertneri', 'Rhipsalidopsis gaertneri']],
  ['mistletoe-cactus', 'Mistletoe cactus', 'Rhipsalis baccifera', 'trailsucc', 9, 30, 'bright indirect', 's', 's', ['rhipsalis', 'spaghetti cactus'], ['Rhipsalis cassutha']],
  // Succulents and cacti
  ['echeveria', 'Echeveria', 'Echeveria elegans', 'succulent', 14, 60, 'direct', 's', 's', ['mexican snowball', 'hens and chicks (echeveria)', 'mexican gem'], ['Echeveria'], null],
  ['zebra-haworthia', 'Zebra haworthia', 'Haworthiopsis attenuata', 'succulent', 14, 60, 'bright indirect', 's', 's', ['zebra plant', 'zebra cactus', 'haworthia'], ['Haworthia attenuata', 'Haworthia fasciata', 'Haworthiopsis fasciata']],
  ['hens-and-chicks', 'Hens and chicks', 'Sempervivum tectorum', 'succulent', 14, 60, 'direct', 's', 's', ['houseleek', 'sempervivum'], ['Sempervivum']],
  ['panda-plant', 'Panda plant', 'Kalanchoe tomentosa', 'succulent', 14, 60, 'bright indirect', 't', 't', ['pussy ears', 'chocolate soldier'], []],
  ['gollum-jade', 'Gollum jade', "Crassula ovata 'Gollum'", 'succulent', 14, 60, 'direct', 't', 't', ['shrek ear', 'finger jade', 'hobbit jade'], []],
  ['african-milk-tree', 'African milk tree', 'Euphorbia trigona', 'cactus', 18, 60, 'bright indirect', 't', 't', ['cathedral cactus', 'friendship cactus'], [], 'The milky sap irritates skin, eyes and mouths.'],
  ['pencil-cactus', 'Pencil cactus', 'Euphorbia tirucalli', 'cactus', 18, 60, 'direct', 't', 't', ['firesticks', 'milk bush', 'sticks on fire'], [], 'The milky sap irritates skin, eyes and mouths.'],
  ['bunny-ears-cactus', 'Bunny ears cactus', 'Opuntia microdasys', 'cactus', 21, 60, 'direct', 'u', 'u', ['polka dot cactus', 'angel’s wings'], [], 'Not on the ASPCA lists. Its fine bristles hurt mouths and paws.'],
  ['golden-barrel-cactus', 'Golden barrel cactus', 'Kroenleinia grusonii', 'cactus', 21, 60, 'direct', 'u', 'u', ['mother-in-law’s cushion', 'golden ball'], ['Echinocactus grusonii'], 'Not on the ASPCA lists. The spines are the main danger.'],
  ['moon-cactus', 'Moon cactus', 'Gymnocalycium mihanovichii', 'cactus', 14, 60, 'bright indirect', 'u', 'u', ['ruby ball cactus', 'hibotan'], [], 'Not on the ASPCA lists. Keep out of reach.', 'It is two cacti grafted together; the colored top needs the green base to live.'],
  ['pincushion-cactus', 'Pincushion cactus', 'Mammillaria elongata', 'cactus', 21, 60, 'direct', 'u', 'u', ['mammillaria', 'ladyfinger cactus'], ['Mammillaria'], 'Not on the ASPCA lists. The spines are the main danger.'],
  ['fairy-castle-cactus', 'Fairy castle cactus', 'Acanthocereus tetragonus', 'cactus', 21, 60, 'direct', 'u', 'u', ['fairy castle'], ['Cereus tetragonus'], 'Not on the ASPCA lists. Keep out of reach.'],
  ['living-stones', 'Living stones', 'Lithops', 'cactus', 28, 0, 'direct', 'u', 'u', ['lithops', 'pebble plant'], ['Lithops lesliei'], 'Not on the ASPCA lists. Keep out of reach.', 'Very little water: none at all while the old leaves shrivel and new ones form.'],
  // Herbs
  ['mint', 'Mint', 'Mentha spicata', 'herb', 3, 30, 'direct', 't', 't', ['spearmint', 'peppermint'], ['Mentha × piperita', 'Mentha'], 'Large amounts can upset the stomach.', 'Thirsty: keep the soil moist. It grows fast; pinch it often.'],
  ['rosemary', 'Rosemary', 'Salvia rosmarinus', 'herb', 6, 45, 'direct', 's', 's', ['rosmarinus'], ['Rosmarinus officinalis'], null, 'Likes drying out a little between drinks, unlike most herbs.'],
  ['thyme', 'Thyme', 'Thymus vulgaris', 'herb', 6, 45, 'direct', 's', 's', ['garden thyme', 'common thyme'], [], null, 'Let the top of the soil dry between drinks.'],
  ['parsley', 'Parsley', 'Petroselinum crispum', 'herb', 3, 30, 'direct', 't', 't', ['curly parsley', 'flat-leaf parsley'], [], 'Large amounts can make pets sensitive to sunlight.'],
  ['chives', 'Chives', 'Allium schoenoprasum', 'herb', 3, 30, 'direct', 't', 't', ['garden chives'], [], 'Onion family: harmful to cats and dogs.'],
  ['cilantro', 'Cilantro', 'Coriandrum sativum', 'herb', 3, 30, 'direct', 'u', 'u', ['coriander', 'chinese parsley'], [], 'Not on the ASPCA lists. Generally considered safe, but treat it as toxic to be careful.', 'Bolts in heat: sow a few seeds every few weeks.'],
  ['oregano', 'Oregano', 'Origanum vulgare', 'herb', 5, 45, 'direct', 't', 't', ['wild marjoram'], [], 'Can upset the stomach.'],
  ['sage', 'Sage', 'Salvia officinalis', 'herb', 6, 45, 'direct', 'u', 'u', ['garden sage', 'common sage'], [], 'Not on the ASPCA lists by this name. Treat it as toxic to be careful.'],
  ['dill', 'Dill', 'Anethum graveolens', 'herb', 3, 30, 'direct', 'u', 'u', ['dill weed'], [], 'Not on the ASPCA lists by this name. Treat it as toxic to be careful.'],
  ['lemon-balm', 'Lemon balm', 'Melissa officinalis', 'herb', 3, 30, 'direct', 't', 't', ['balm', 'melissa'], [], 'Can upset the stomach.'],
  // Patio plants
  ['geranium', 'Geranium', 'Pelargonium × hortorum', 'patio', 4, 14, 'direct', 't', 't', ['zonal geranium', 'pelargonium'], ['Pelargonium hortorum', 'Pelargonium zonale'], null, 'Let the top of the soil dry; geraniums hate wet feet. Remove faded flowers.'],
  ['lavender', 'Lavender', 'Lavandula angustifolia', 'patio', 7, 60, 'direct', 't', 't', ['english lavender', 'common lavender'], ['Lavandula officinalis'], 'Mildly toxic: can upset the stomach.', 'Likes it dry and sunny. Never let it sit in wet soil.'],
  ['hibiscus', 'Hibiscus', 'Hibiscus rosa-sinensis', 'patio', 3, 14, 'direct', 's', 's', ['chinese hibiscus', 'tropical hibiscus'], []],
  ['meyer-lemon', 'Meyer lemon tree', 'Citrus × meyeri', 'patio', 6, 30, 'direct', 't', 't', ['lemon tree', 'meyer lemon'], ['Citrus meyeri', 'Citrus limon'], 'The leaves and peel contain oils that upset pets.', 'Water deeply when the top few centimeters (an inch) are dry; bring inside before frost.'],
  ['petunia', 'Petunia', 'Petunia × atkinsiana', 'patio', 2, 14, 'direct', 's', 's', ['garden petunia'], ['Petunia hybrida', 'Petunia × hybrida']],
  ['fuchsia', 'Fuchsia', 'Fuchsia hybrida', 'patio', 3, 14, 'bright indirect', 's', 's', ['lady’s eardrops'], ['Fuchsia × hybrida', 'Fuchsia magellanica'], null, 'Likes part shade and evenly moist soil.'],
  ['cherry-tomato', 'Cherry tomato', 'Solanum lycopersicum', 'patio', 2, 14, 'direct', 't', 't', ['tomato plant', 'tomato'], ['Lycopersicon esculentum'], 'The green parts of the plant are toxic; ripe fruit is not the problem.', 'Water deeply and evenly; uneven watering splits the fruit.'],
  ['strawberry', 'Strawberry', 'Fragaria × ananassa', 'patio', 3, 14, 'direct', 's', 's', ['garden strawberry'], ['Fragaria ananassa'], null],
  ['bougainvillea', 'Bougainvillea', 'Bougainvillea glabra', 'patio', 7, 21, 'direct', 's', 's', ['paper flower'], ['Bougainvillea spectabilis'], 'Listed as non-toxic, but the thorns can hurt.', 'Flowers best when kept on the dry side.']
];
for (const [key, name, botanical, group, water, feed, light, cats, dogs, aliases, synonyms, petNote, tip] of MORE_SPECIES) {
  const g = CARE_GROUPS[group], st = { s: 'safe', t: 'toxic', u: 'unknown' };
  CARE_LIBRARY.push({ key, name, botanical, shape: g.shape, waterEveryDays: water, feedEveryDays: feed || null, light,
    lightText: g.lightText, humidity: g.humidity, temperature: g.temperature, cats: st[cats], dogs: st[dogs],
    petNote: petNote || ((cats === 'u' || dogs === 'u') ? 'Not on the ASPCA lists. Treat it as toxic to be careful.' : undefined),
    problems: g.problems, tip: tip || g.tip, amount: g.amount, aliases, botanicalSynonyms: synonyms, group });
}
/* Aliases, synonyms and watering amounts for the original 22 species. */
const ORIGINAL_EXTRAS = {
  'pothos': [['golden pothos', "devil's ivy", 'money plant', 'devils ivy'], ['Scindapsus aureus', 'Pothos aureus', 'Epipremnum pinnatum aureum'], 'vine'],
  'snake-plant': [["mother-in-law's tongue", 'sansevieria', "viper's bowstring hemp"], ['Sansevieria trifasciata', 'Dracaena trifasciata'], 'succulent'],
  'zz-plant': [['zanzibar gem', 'zz', 'eternity plant'], [], 'succulent'],
  'monstera': [['swiss cheese plant', 'split-leaf philodendron', 'monstera deliciosa'], ['Philodendron pertusum'], 'aroid'],
  'peace-lily': [['spathiphyllum', 'white sails', 'closet plant'], ['Spathiphyllum wallisii', 'Spathiphyllum floribundum'], 'aroid'],
  'spider-plant': [['airplane plant', 'ribbon plant', 'spider ivy'], ['Chlorophytum comosum'], 'vine'],
  'fiddle-leaf-fig': [['fiddle leaf', 'fiddle-leaf'], ['Ficus pandurata'], 'ficus'],
  'rubber-plant': [['rubber tree', 'rubber fig', 'ficus elastica', 'tineke', 'burgundy rubber plant'], [], 'ficus'],
  'heartleaf-philodendron': [['sweetheart plant', 'philodendron', 'heart-leaf philodendron'], ['Philodendron scandens', 'Philodendron oxycardium', 'Philodendron cordatum'], 'vine'],
  'aloe-vera': [['aloe', 'medicinal aloe', 'burn plant'], ['Aloe barbadensis'], 'succulent'],
  'jade-plant': [['money tree (jade)', 'jade', 'friendship tree'], ['Crassula argentea', 'Crassula portulacea'], 'succulent'],
  'boston-fern': [['sword fern', 'nephrolepis'], ['Nephrolepis exaltata'], 'fern'],
  'calathea': [['peacock plant', 'zebra plant (calathea)', 'calathea'], [], 'prayer'],
  'chinese-evergreen': [['aglaonema', 'chinese evergreen'], ['Aglaonema commutatum'], 'aroid'],
  'peperomia': [['radiator plant', 'peperomia'], [], 'peperomia'],
  'string-of-pearls': [['string of beads', 'rosary plant'], ['Senecio rowleyanus', 'Curio rowleyanus'], 'trailsucc'],
  'christmas-cactus': [['holiday cactus', 'thanksgiving cactus', 'schlumbergera'], ['Schlumbergera × buckleyi', 'Schlumbergera truncata', 'Schlumbergera bridgesii'], 'bromeliad'],
  'phalaenopsis': [['moth orchid', 'orchid', 'phalaenopsis orchid'], ['Phalaenopsis amabilis'], 'bromeliad'],
  'english-ivy': [['common ivy', 'ivy', 'hedera'], ['Hedera helix'], 'vine'],
  'bird-of-paradise': [['strelitzia', 'crane flower', 'white bird of paradise'], ['Strelitzia reginae', 'Strelitzia nicolai'], 'aroid'],
  'basil': [['sweet basil', 'genovese basil'], ['Ocimum basilicum'], 'herb'],
  'succulent': [['succulents', 'mixed succulents'], [], 'succulent']
};
for (const sp of CARE_LIBRARY) {
  const x = ORIGINAL_EXTRAS[sp.key];
  if (!x) continue;
  sp.aliases = x[0]; sp.botanicalSynonyms = x[1]; sp.amount = CARE_GROUPS[x[2]].amount; sp.group = x[2];
}

/* Pet safety checked against the ASPCA cats and dogs plant lists (2026-12-13). Where a row above disagreed,
 * this table wins. 'unknown' = not on the ASPCA lists: the app says "treat as toxic". */
const NL = 'Not on the ASPCA lists by this name.';
const ASPCA_FIXES = {
  'zz-plant': ['unknown', 'Not on the ASPCA lists, but it contains calcium oxalate crystals. Treat as toxic.'],
  'fiddle-leaf-fig': ['unknown', NL + ' Ficus sap irritates mouths and skin, so treat it as toxic.'],
  'rubber-plant': ['unknown', NL + ' Ficus sap irritates mouths and skin, so treat it as toxic.'],
  'string-of-pearls': ['unknown', NL + ' Senecio plants are known to be toxic, so keep it away from pets.'],
  'cebu-blue-pothos': ['unknown', NL + ' Golden pothos is toxic, so treat this one as toxic too.'],
  'satin-pothos': ['toxic', null],
  'monstera-adansonii': ['unknown', NL + ' Like monstera, it contains calcium oxalate crystals. Treat as toxic.'],
  'tradescantia-nanouk': ['toxic', 'The sap can irritate skin and mouths.'],
  'creeping-fig': ['unknown', NL + ' Ficus sap irritates mouths and skin, so treat it as toxic.'],
  'string-of-hearts': ['unknown', NL + ' Generally thought to be harmless, but treat it as toxic to be careful.'],
  'hoya-kerrii': ['safe', null],
  'hoya-pubicalyx': ['safe', null],
  'anthurium': ['unknown', NL + ' Other anthuriums are toxic, so treat it as toxic.'],
  'croton': ['unknown', NL + ' Its milky sap irritates mouths and skin, so treat it as toxic.'],
  'norfolk-island-pine': ['safe', null],
  'prayer-plant': ['unknown', NL + ' Its relatives (calatheas) are non-toxic, but treat it as toxic to be careful.'],
  'stromanthe-triostar': ['unknown', NL + ' Its relatives (calatheas) are non-toxic, but treat it as toxic to be careful.'],
  'never-never-plant': ['unknown', NL + ' Its relatives (calatheas) are non-toxic, but treat it as toxic to be careful.'],
  'maidenhair-fern': ['unknown', null], 'birds-nest-fern': ['unknown', null], 'kimberly-queen-fern': ['unknown', null], 'blue-star-fern': ['unknown', null],
  'majesty-palm': ['safe', null],
  'string-of-turtles': ['safe', null],
  'dendrobium-orchid': ['unknown', null], 'urn-plant': ['unknown', null], 'easter-cactus': ['unknown', null], 'hens-and-chicks': ['unknown', null],
  'african-milk-tree': ['unknown', NL + ' The milky sap irritates skin, eyes and mouths, so treat it as toxic.'],
  'bunny-ears-cactus': ['safe', 'Listed as non-toxic, but its fine bristles hurt mouths and paws.'],
  'cilantro': ['safe', null], 'sage': ['safe', null], 'dill': ['safe', null], 'lemon-balm': ['safe', null],
  'hibiscus': ['unknown', null],
  'meyer-lemon': ['unknown', NL + ' Citrus leaves and peel contain oils that upset pets, so treat it as toxic.'],
  'fuchsia': ['unknown', null],
  'bougainvillea': ['unknown', NL + ' The thorns can hurt, and treat it as toxic to be careful.']
};
for (const sp of CARE_LIBRARY) {
  const f = ASPCA_FIXES[sp.key]; if (!f) continue;
  sp.cats = sp.dogs = f[0];
  sp.petNote = f[1] || (f[0] === 'unknown' ? 'Not on the ASPCA lists. Treat it as toxic to be careful.' : undefined);
}

/* ---------- Care by kind: plants the guide doesn't know by name ----------
 * The scanner gives genus + family. A plant not in the guide gets the general care of its kind (one entry per
 * care group, key 'general-<group>', generic: true; hidden from the species picker). Schedules are the median of
 * the guide's own species in that group, so they stay as conservative as the rest of the guide. */
const GROUP_LABEL = { vine: 'Trailing vine', aroid: 'Aroid', alocasia: 'Elephant ear', prayer: 'Prayer plant', fern: 'Fern', palm: 'Palm',
  cane: 'Indoor tree', ficus: 'Leafy tree', hoya: 'Wax plant', peperomia: 'Peperomia', small: 'Leafy houseplant', flowering: 'Flowering houseplant',
  bromeliad: 'Orchid and bromeliad', begonia: 'Begonia', succulent: 'Succulent', trailsucc: 'Trailing succulent', cactus: 'Cactus', herb: 'Herb',
  patio: 'Outdoor pot plant', general: 'Houseplant' };
CARE_GROUPS.general = { shape: 'round', lightText: 'Bright indirect light suits most houseplants. Move it closer to a window if it stretches or fades.',
  humidity: 'Average room humidity is usually fine.', temperature: '16–27 °C (60–80 °F). Keep away from drafts and heaters.',
  problems: ['Yellow leaves from soggy soil', 'Drooping when the soil is bone-dry', 'Leggy growth in low light'],
  tip: 'Water when the top few centimeters (an inch) of soil are dry, then let the extra drain away.',
  amount: 'Water slowly until it runs out of the bottom, then empty the saucer.' };
{
  const median = a => { const v = a.filter(x => x != null).sort((x, y) => x - y); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
  const mode = a => { const n = {}; a.forEach(x => { n[x] = (n[x] || 0) + 1; }); return Object.keys(n).sort((x, y) => n[y] - n[x])[0]; };
  for (const g of Object.keys(GROUP_LABEL)) {
    const mem = CARE_LIBRARY.filter(sp => sp.group === g), G = CARE_GROUPS[g];
    const toxicFamily = g === 'aroid' || g === 'alocasia';
    CARE_LIBRARY.push({ key: `general-${g}`, name: `${GROUP_LABEL[g]} (general care)`, botanical: '', generic: true, group: g, groupLabel: GROUP_LABEL[g],
      shape: G.shape, waterEveryDays: median(mem.map(x => x.waterEveryDays)) || 7, feedEveryDays: mem.length ? median(mem.map(x => x.feedEveryDays)) : 30,
      light: mem.length ? mode(mem.map(x => x.light)) : 'medium', lightText: G.lightText, humidity: G.humidity, temperature: G.temperature,
      cats: toxicFamily ? 'toxic' : 'unknown', dogs: toxicFamily ? 'toxic' : 'unknown',
      petNote: toxicFamily ? 'Plants in this family contain calcium oxalate, which irritates mouths. Keep it out of reach.'
        : 'Pet safety depends on the exact species. Treat it as toxic to be careful.',
      problems: G.problems, tip: G.tip, amount: G.amount, aliases: [], botanicalSynonyms: [] });
  }
}
/* Genus -> group, checked before the guide's own genera (which are added automatically by majority). */
const GENUS_GROUP = {
  // aroids and relatives
  Homalomena: 'aroid', Schismatoglottis: 'aroid', Amydrium: 'aroid', Zamioculcas: 'succulent', Xanthosoma: 'alocasia', Colocasia: 'alocasia', Caladium: 'alocasia',
  Dracaena: 'cane', Sansevieria: 'succulent', Calathea: 'prayer', Euphorbia: 'cactus',
  // leafy houseplants
  Callisia: 'small', Gynura: 'small', Soleirolia: 'small', Pellionia: 'small', Iresine: 'small', Coleus: 'small', Solenostemon: 'small', Selaginella: 'fern',
  Polyscias: 'ficus', Fatsia: 'ficus', Radermachera: 'ficus', Ardisia: 'ficus', Schefflera: 'ficus', Pandanus: 'cane', Musa: 'alocasia', Ensete: 'alocasia',
  Dischidia: 'hoya', Aptenia: 'trailsucc',
  // flowering
  Saintpaulia: 'flowering', Episcia: 'flowering', Aeschynanthus: 'flowering', Columnea: 'flowering', Nematanthus: 'flowering', Sinningia: 'flowering',
  Primula: 'flowering', Gerbera: 'flowering', Clivia: 'flowering', Narcissus: 'flowering', Hyacinthus: 'flowering', Muscari: 'flowering', Tulipa: 'flowering',
  Medinilla: 'flowering', Aphelandra: 'flowering', Justicia: 'flowering', Crossandra: 'flowering', Exacum: 'flowering', Gardenia: 'flowering', Coffea: 'flowering',
  Rhododendron: 'flowering', Spathiphyllum: 'aroid', Hatiora: 'bromeliad', Epiphyllum: 'bromeliad', Disocactus: 'bromeliad', Lepismium: 'bromeliad',
  // succulents
  Haworthia: 'succulent', Gasteria: 'succulent', Agave: 'succulent', Graptopetalum: 'succulent', Graptoveria: 'succulent', Pachyphytum: 'succulent',
  Aeonium: 'succulent', Adromischus: 'succulent', Cotyledon: 'succulent', Kleinia: 'succulent', Portulacaria: 'succulent', Adenium: 'succulent',
  Pachypodium: 'succulent', Faucaria: 'succulent', Pleiospilos: 'succulent', Stapelia: 'succulent', Huernia: 'succulent', Gasteraloe: 'succulent',
  Astroloba: 'succulent', Aloiampelos: 'succulent', Dudleya: 'succulent', Orostachys: 'succulent', Delosperma: 'succulent',
  // herbs
  Rosmarinus: 'herb', Artemisia: 'herb', Levisticum: 'herb', Cymbopogon: 'herb', Laurus: 'herb', Stevia: 'herb', Satureja: 'herb',
  // outdoor pots
  Hemerocallis: 'patio', Kniphofia: 'patio', Phormium: 'patio', Mandevilla: 'patio', Nerium: 'patio', Plumeria: 'patio', Trachelospermum: 'patio',
  Vinca: 'patio', Catharanthus: 'patio', Jasminum: 'patio', Passiflora: 'patio', Ipomoea: 'patio', Clematis: 'patio', Ophiopogon: 'patio', Liriope: 'patio',
  Impatiens: 'patio', Calibrachoa: 'patio', Capsicum: 'patio', Rosa: 'patio', Hydrangea: 'patio', Chrysanthemum: 'patio', Olea: 'patio', Murraya: 'patio'
};
const FAMILY_GROUP = {
  Araceae: 'aroid', Marantaceae: 'prayer', Arecaceae: 'palm', Cycadaceae: 'palm', Zamiaceae: 'palm', Araucariaceae: 'palm', Moraceae: 'ficus',
  Araliaceae: 'ficus', Piperaceae: 'peperomia', Bromeliaceae: 'bromeliad', Orchidaceae: 'bromeliad', Begoniaceae: 'begonia', Gesneriaceae: 'flowering',
  Commelinaceae: 'small', Urticaceae: 'small', Acanthaceae: 'small', Oxalidaceae: 'small', Asparagaceae: 'cane', Pandanaceae: 'cane',
  Amaryllidaceae: 'flowering', Liliaceae: 'flowering', Primulaceae: 'flowering', Rubiaceae: 'flowering', Melastomataceae: 'flowering', Gentianaceae: 'flowering',
  Strelitziaceae: 'aroid', Musaceae: 'alocasia', Heliconiaceae: 'alocasia', Zingiberaceae: 'alocasia',
  Cactaceae: 'cactus', Crassulaceae: 'succulent', Aizoaceae: 'succulent', Asphodelaceae: 'succulent', Didiereaceae: 'succulent', Portulacaceae: 'succulent',
  Talinaceae: 'succulent', Anacampserotaceae: 'succulent', Lamiaceae: 'herb', Apiaceae: 'herb',
  Solanaceae: 'patio', Rosaceae: 'patio', Geraniaceae: 'patio', Asteraceae: 'patio', Rutaceae: 'patio', Fabaceae: 'patio', Verbenaceae: 'patio',
  Onagraceae: 'patio', Nyctaginaceae: 'patio', Malvaceae: 'patio', Oleaceae: 'patio', Hydrangeaceae: 'patio', Ericaceae: 'patio', Plumbaginaceae: 'patio',
  Brassicaceae: 'patio', Cucurbitaceae: 'patio', Caryophyllaceae: 'patio', Campanulaceae: 'patio', Violaceae: 'patio', Balsaminaceae: 'patio',
  Tropaeolaceae: 'patio', Iridaceae: 'patio', Convolvulaceae: 'patio', Bignoniaceae: 'patio', Lythraceae: 'patio', Myrtaceae: 'patio',
  Scrophulariaceae: 'patio', Plantaginaceae: 'patio', Ranunculaceae: 'patio', Papaveraceae: 'patio', Poaceae: 'patio', Cannaceae: 'patio',
  Amaranthaceae: 'patio', Buxaceae: 'patio', Cupressaceae: 'patio', Pinaceae: 'patio', Polemoniaceae: 'patio', Paeoniaceae: 'patio'
};
for (const f of ['Polypodiaceae', 'Pteridaceae', 'Nephrolepidaceae', 'Aspleniaceae', 'Dryopteridaceae', 'Davalliaceae', 'Blechnaceae', 'Athyriaceae',
  'Thelypteridaceae', 'Lygodiaceae', 'Dennstaedtiaceae', 'Osmundaceae', 'Cyatheaceae', 'Dicksoniaceae', 'Selaginellaceae', 'Lomariopsidaceae', 'Tectariaceae']) FAMILY_GROUP[f] = 'fern';
/* Genera in the guide itself, by majority group (e.g. most Dracaena are canes; snake plants match by species first). */
const LIBRARY_GENUS_GROUP = (() => {
  const votes = {};
  for (const sp of CARE_LIBRARY) if (!sp.generic && sp.group) for (const b of [sp.botanical, ...(sp.botanicalSynonyms || [])]) {
    const g = String(b || '').replace(/^×\s*/, '').split(/\s+/)[0];
    if (/^[A-Z][a-z]+$/.test(g) && g !== 'Various') { const v = votes[g] = votes[g] || {}; v[sp.group] = (v[sp.group] || 0) + 1; }
  }
  return Object.fromEntries(Object.entries(votes).map(([g, v]) => [g, Object.keys(v).sort((a, b) => v[b] - v[a])[0]]));
})();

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
      { title: 'Hungry plant', tags: ['natural'], tell: 'Older leaves turn pale evenly and it has not been fed for months in the growing season.', fix: 'Feed with a balanced houseplant fertilizer at half strength in spring and summer.' }
    ]
  },
  {
    key: 'tips', label: 'Brown crispy tips',
    causes: [
      { title: 'Dry air', tags: ['dry'], tell: 'Just the tips and edges are brown. Worse in winter with the heating on. Common in calatheas and ferns.', fix: 'Group plants together, use a pebble tray with water, or move it away from radiators.' },
      { title: 'Uneven watering', tags: ['under'], tell: 'The soil sometimes gets completely dry between waterings.', fix: 'Water a little sooner. Soak the whole root ball each time rather than giving small sips.' },
      { title: 'Tap water or fertilizer salts', tags: ['natural'], tell: 'White crust on the soil or pot. Spider plants, dracaenas and calatheas are sensitive.', fix: 'Use filtered or rain water. Flush the soil with plenty of water every few months. Feed less.' },
      { title: 'Too much direct sun', tags: ['sun'], tell: 'Brown, papery patches on the leaves facing the window.', fix: 'Move it back from the glass or filter the light with a sheer curtain.' }
    ]
  },
  {
    key: 'droop', label: 'Drooping', opposite: true,
    causes: [
      { title: 'Thirsty', tags: ['under'], tell: 'Soil is dry several centimeters down and the pot feels light. Leaves are limp but not mushy.', fix: 'Water thoroughly. It should perk up within a few hours to a day.' },
      { title: 'Overwatered (roots struggling)', tags: ['over'], tell: 'Soil is wet, yet the plant still droops. Stems may be soft or the soil smells sour.', fix: 'Stop watering. Let it dry out. If stems are mushy, check the roots (see "Mushy stem").' },
      { title: 'Shock from a move or cold', tags: ['cold'], tell: 'It drooped right after being moved, repotted, or sitting near a cold window or door.', fix: 'Keep it somewhere warm and stable, out of drafts. Give it a week or two to settle.' }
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
      { title: 'Not enough light', tags: ['lowlight'], tell: 'Long bare stems with big gaps between small leaves, all leaning toward the window.', fix: 'Move it to a brighter spot. Turn the pot a quarter turn every week or two.' },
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
      { title: 'Sudden change', tags: ['cold'], tell: 'Leaves fell after a move, a repot, or a cold draft. Fiddle leaf figs are famous for this.', fix: 'Keep it in one bright, warm spot away from doors and radiators. It should settle in a few weeks.' },
      { title: 'Too much water', tags: ['over'], tell: 'Leaves yellow first and then drop. Soil stays damp.', fix: 'Let the soil dry out more between waterings.' },
      { title: 'Too little water', tags: ['under'], tell: 'Leaves go crispy or wrinkled before dropping. Soil is very dry.', fix: 'Water thoroughly and check the soil a bit sooner next time.' },
      { title: 'Not enough light', tags: ['lowlight'], tell: 'Lower leaves drop slowly over weeks, mostly in winter.', fix: 'Move it closer to a window.' }
    ]
  },
  {
    key: 'nogrowth', label: 'No new growth',
    causes: [
      { title: 'Winter rest', tags: ['natural'], tell: 'It is fall or winter and the plant otherwise looks fine.', fix: 'Totally normal. Water less and skip feeding until spring.' },
      { title: 'Not enough light', tags: ['lowlight'], tell: 'Far from a window, or the window faces a wall or north (south in the southern hemisphere).', fix: 'Give it more light. This is the most common reason plants stall.' },
      { title: 'Root-bound or hungry', tags: ['natural'], tell: 'Roots poke out of the drainage holes or circle the pot. Not fed for a long time.', fix: 'Repot into a pot 2–5 cm (1–2 in) wider in spring, or feed during the growing season.' }
    ]
  }
];
