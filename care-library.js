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
    tip: 'Water when the top 2 inches of soil are dry, then let it drain fully.'
  },
  {
    key: 'peace-lily', name: 'Peace lily', botanical: 'Spathiphyllum spp.', shape: 'fan',
    waterEveryDays: 6, feedEveryDays: 42, light: 'medium',
    lightText: 'Medium to low indirect light. Direct sun scorches it.',
    humidity: 'Likes higher humidity.',
    temperature: '18–27 °C (65–80 °F)',
    cats: 'toxic', dogs: 'toxic', petNote: 'Not a true lily, but it irritates the mouth and stomach.',
    problems: ['Dramatic wilting when thirsty (it recovers fast)', 'Brown tips from tap water or dry air', 'No flowers in low light'],
    tip: 'Water when the top inch is dry. It droops clearly when it needs a drink.'
  },
  {
    key: 'spider-plant', name: 'Spider plant', botanical: 'Chlorophytum comosum', shape: 'spiky',
    waterEveryDays: 7, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright indirect light; tolerates medium light.',
    humidity: 'Average humidity is fine.',
    temperature: '13–27 °C (55–80 °F)',
    cats: 'safe', dogs: 'safe',
    problems: ['Brown tips from fluoride in tap water', 'Pale leaves in low light', 'Root rot in soggy soil'],
    tip: 'Water when the top inch or so is dry. Rain or filtered water helps the tips.'
  },
  {
    key: 'fiddle-leaf-fig', name: 'Fiddle leaf fig', botanical: 'Ficus lyrata', shape: 'round',
    waterEveryDays: 9, feedEveryDays: 30, light: 'bright indirect',
    lightText: 'Bright light, some gentle direct sun is good. Hates being moved.',
    humidity: 'Medium humidity.',
    temperature: '18–30 °C (65–85 °F). No cold drafts.',
    cats: 'toxic', dogs: 'toxic',
    problems: ['Dropping leaves after a move or draft', 'Brown spots from overwatering', 'Leaning toward the window'],
    tip: 'Water thoroughly when the top 2 inches are dry. Keep it in one spot.'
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
    tip: 'Water when the top inch of soil is dry.'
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
    tip: 'Keep the soil lightly moist; water when the top inch is dry.'
  },
  {
    key: 'bird-of-paradise', name: 'Bird of paradise', botanical: 'Strelitzia reginae', shape: 'tall',
    waterEveryDays: 7, feedEveryDays: 30, light: 'direct',
    lightText: 'As much bright light as possible, including direct sun.',
    humidity: 'Medium humidity.',
    temperature: '18–30 °C (65–85 °F)',
    cats: 'toxic', dogs: 'toxic', petNote: 'Mildly toxic: can cause stomach upset.',
    problems: ['Leaves splitting (natural)', 'Curling leaves when thirsty', 'Brown edges in dry air'],
    tip: 'Water when the top 2 inches are dry. Less in winter.'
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
    problems: ['Drops leaves in winter or after a move (often regrows)', 'Spider mites in dry air', 'Root rot from cold, wet soil'], tip: 'Let the top inch dry, then water. Water less in winter; it may rest.', amount: 'Water thoroughly, then empty the saucer. Never let it sit in water.' },
  prayer: { shape: 'round', lightText: 'Medium indirect light. Direct sun fades and burns the patterned leaves.', humidity: 'Likes high humidity. Crispy edges mean the air is too dry.', temperature: '18–27 °C (65–80 °F)',
    problems: ['Crispy brown edges from dry air or hard tap water', 'Curling leaves when thirsty', 'Yellowing from soggy soil'], tip: 'Keep the soil lightly moist, never soggy. Filtered or rain water helps.', amount: 'Water until it drains; keep the soil lightly moist.' },
  fern: { shape: 'spiky', lightText: 'Medium indirect light. No direct sun.', humidity: 'Likes high humidity. A bathroom with a window is ideal.', temperature: '16–24 °C (60–75 °F)',
    problems: ['Crispy fronds when the soil dries out', 'Brown tips in dry air', 'Shedding leaflets after a move'], tip: 'Do not let it dry out completely. Check the soil often in summer.', amount: 'Water until it drains; keep the soil evenly moist.' },
  palm: { shape: 'spiky', lightText: 'Bright indirect light; tolerates medium light.', humidity: 'Average humidity is fine; brown tips mean dry air.', temperature: '16–29 °C (60–85 °F)',
    problems: ['Brown leaf tips from dry air or salty water', 'Spider mites in dry rooms', 'Yellow fronds from overwatering'], tip: 'Water when the top third of the soil is dry. Trim only fully brown fronds.', amount: 'Water thoroughly until it drains, then empty the saucer.' },
  cane: { shape: 'tall', lightText: 'Medium to bright indirect light. Tolerates lower light.', humidity: 'Average room humidity is fine.', temperature: '16–29 °C (60–85 °F)',
    problems: ['Brown tips from fluoride or dry air', 'Yellow lower leaves from overwatering', 'Leaning toward the window'], tip: 'Let the top half of the soil dry. It prefers being a little dry to being wet.', amount: 'Water until it drains, then empty the saucer.' },
  ficus: { shape: 'round', lightText: 'Bright indirect light, some gentle sun. Dislikes being moved.', humidity: 'Average humidity is fine.', temperature: '16–29 °C (60–85 °F). No cold drafts.',
    problems: ['Drops leaves after a move or a draft', 'Brown spots from overwatering', 'Leggy in low light'], tip: 'Water when the top inch is dry. Keep it in one spot.', amount: 'Water thoroughly until it drains, then empty the saucer.' },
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
  ['meyer-lemon', 'Meyer lemon tree', 'Citrus × meyeri', 'patio', 6, 30, 'direct', 't', 't', ['lemon tree', 'meyer lemon'], ['Citrus meyeri', 'Citrus limon'], 'The leaves and peel contain oils that upset pets.', 'Water deeply when the top inch is dry; bring inside before frost.'],
  ['petunia', 'Petunia', 'Petunia × atkinsiana', 'patio', 2, 14, 'direct', 's', 's', ['garden petunia'], ['Petunia hybrida', 'Petunia × hybrida']],
  ['fuchsia', 'Fuchsia', 'Fuchsia hybrida', 'patio', 3, 14, 'bright indirect', 's', 's', ['lady’s eardrops'], ['Fuchsia × hybrida', 'Fuchsia magellanica'], null, 'Likes part shade and evenly moist soil.'],
  ['cherry-tomato', 'Cherry tomato', 'Solanum lycopersicum', 'patio', 2, 14, 'direct', 't', 't', ['tomato plant', 'tomato'], ['Lycopersicon esculentum'], 'The green parts of the plant are toxic; ripe fruit is not the problem.', 'Water deeply and evenly; uneven watering splits the fruit.'],
  ['strawberry', 'Strawberry', 'Fragaria × ananassa', 'patio', 3, 14, 'direct', 's', 's', ['garden strawberry'], ['Fragaria ananassa'], null],
  ['bougainvillea', 'Bougainvillea', 'Bougainvillea glabra', 'patio', 7, 21, 'direct', 's', 's', ['paper flower'], ['Bougainvillea spectabilis'], 'Listed as non-toxic, but the thorns can hurt.', 'Flowers best when kept on the dry side.'],
  // 1.24: 89 more kinds (250 in all). Pet safety checked against the ASPCA plant pages on 2026-12-18; "safe" only
  // where the ASPCA lists that plant (or its genus) as non-toxic, everything unlisted is 'u' (treat as toxic).
  ['philodendron-lemon-lime', 'Lemon Lime philodendron', "Philodendron hederaceum 'Lemon Lime'", 'vine', 9, 30, 'medium', 't', 't', ['lemon lime philodendron', 'neon philodendron'], []],
  ['philodendron-silver-sword', 'Silver Sword philodendron', 'Philodendron hastatum', 'aroid', 9, 30, 'bright indirect', 't', 't', ['silver sword', 'hastatum'], ['Philodendron glaucophyllum']],
  ['monstera-thai-constellation', 'Monstera Thai Constellation', "Monstera deliciosa 'Thai Constellation'", 'aroid', 9, 30, 'bright indirect', 't', 't', ['thai constellation', 'variegated monstera'], []],
  ['pink-syngonium', 'Pink arrowhead plant', "Syngonium podophyllum 'Neon Robusta'", 'vine', 8, 30, 'medium', 't', 't', ['pink syngonium', 'neon robusta', 'pink allusion'], []],
  ['alocasia-black-velvet', 'Alocasia Black Velvet', 'Alocasia reginula', 'alocasia', 9, 30, 'bright indirect', 't', 't', ['black velvet', 'little queen alocasia'], []],
  ['alocasia-dragon-scale', 'Alocasia Dragon Scale', "Alocasia baginda 'Dragon Scale'", 'alocasia', 8, 30, 'bright indirect', 't', 't', ['dragon scale'], ['Alocasia baginda']],
  ['banana-plant', 'Banana plant', "Musa acuminata 'Dwarf Cavendish'", 'alocasia', 5, 21, 'bright indirect', 's', 's', ['dwarf banana', 'dwarf cavendish', 'banana tree'], ['Musa acuminata', 'Musa × paradisiaca'], null, 'A thirsty, hungry plant: keep the soil evenly moist in summer and give it your brightest window.'],
  ['calla-lily', 'Calla lily', 'Zantedeschia aethiopica', 'flowering', 5, 21, 'bright indirect', 't', 't', ['arum lily', 'zantedeschia'], ['Zantedeschia elliottiana'], null, 'Keep the soil moist while it flowers. It rests after flowering: water less until new shoots show.'],
  ['hindu-rope-hoya', 'Hindu rope hoya', "Hoya carnosa 'Compacta'", 'hoya', 14, 30, 'bright indirect', 's', 's', ['hindu rope plant', 'krinkle kurl', 'rope hoya'], ["Hoya carnosa 'Krinkle Kurl'", 'Hoya compacta']],
  ['hoya-linearis', 'Hoya linearis', 'Hoya linearis', 'hoya', 9, 30, 'bright indirect', 'u', 'u', ['needle hoya'], [], null, 'Unlike other hoyas it has thin leaves: water when the top inch is dry and do not let it dry out fully.'],
  ['string-of-nickels', 'String of nickels', 'Dischidia nummularia', 'hoya', 9, 30, 'bright indirect', 'u', 'u', ['button orchid', 'dischidia'], []],
  // More flowering houseplants
  ['lipstick-plant', 'Lipstick plant', 'Aeschynanthus radicans', 'flowering', 8, 21, 'bright indirect', 's', 's', ['lipstick vine', 'aeschynanthus'], ['Aeschynanthus humilis', 'Aeschynanthus lobbianus']],
  ['goldfish-plant', 'Goldfish plant', 'Nematanthus gregarius', 'flowering', 8, 21, 'bright indirect', 's', 's', ['goldfish vine', 'nematanthus'], ['Hypocyrta glabra', 'Nematanthus glabra']],
  ['gloxinia', 'Gloxinia', 'Sinningia speciosa', 'flowering', 6, 21, 'bright indirect', 's', 's', ['florist gloxinia'], [], null, 'Water from below and keep water off the fuzzy leaves. It rests after flowering: let it dry until it sprouts again.'],
  ['cape-primrose', 'Cape primrose', 'Streptocarpus × hybridus', 'flowering', 7, 21, 'bright indirect', 's', 's', ['streptocarpus', 'streps'], ['Streptocarpus rexii']],
  ['shrimp-plant', 'Shrimp plant', 'Justicia brandegeeana', 'flowering', 6, 21, 'bright indirect', 'u', 'u', ['mexican shrimp plant'], ['Beloperone guttata']],
  ['zebra-plant', 'Zebra plant', 'Aphelandra squarrosa', 'flowering', 5, 21, 'bright indirect', 'u', 'u', ['aphelandra', 'saffron spike'], [], null, 'Keep the soil evenly moist and the air humid: it drops leaves quickly when it dries out.'],
  ['jasmine', 'Jasmine', 'Jasminum polyanthum', 'flowering', 6, 21, 'bright indirect', 's', 's', ['pink jasmine', 'winter jasmine', 'jasminum'], ['Jasminum officinale'], null, 'Give it a cool, bright spot in winter to set buds. Keep the soil lightly moist.'],
  ['gardenia', 'Gardenia', 'Gardenia jasminoides', 'flowering', 5, 21, 'bright indirect', 't', 't', ['cape jasmine'], ['Gardenia augusta'], null, 'Keep the soil evenly moist and the air humid. Buds drop if it dries out or gets moved.'],
  ['azalea', 'Azalea', 'Rhododendron simsii', 'flowering', 4, 30, 'bright indirect', 't', 't', ['indoor azalea', 'florist azalea'], ['Azalea indica'], 'Even a few leaves can make a pet very sick.', 'Never let it dry out: water as soon as the top of the soil feels dry. It likes a cool room.'],
  ['gerbera-daisy', 'Gerbera daisy', 'Gerbera jamesonii', 'flowering', 5, 21, 'bright indirect', 's', 's', ['gerber daisy', 'barberton daisy', 'transvaal daisy'], []],
  ['clivia', 'Clivia', 'Clivia miniata', 'flowering', 10, 30, 'medium', 't', 't', ['bush lily', 'natal lily'], [], null, 'Let it dry a little between drinks, and keep it cool and nearly dry in winter so it flowers.'],
  ['hyacinth', 'Hyacinth', 'Hyacinthus orientalis', 'flowering', 6, 30, 'bright indirect', 't', 't', ['dutch hyacinth'], [], 'The bulb is the most toxic part.', 'Keep the soil lightly moist while it flowers. After flowering, the bulb can go in the garden.'],
  ['paperwhite', 'Paperwhite', 'Narcissus papyraceus', 'flowering', 5, 30, 'bright indirect', 't', 't', ['paperwhites', 'paperwhite narcissus', 'daffodil'], ['Narcissus tazetta'], 'The bulb is the most toxic part.', 'Keep the soil lightly moist while it flowers. A cool room makes the flowers last.'],
  ['easter-lily', 'Easter lily', 'Lilium longiflorum', 'flowering', 5, 21, 'bright indirect', 't', 's', ['trumpet lily', 'lily'], [], 'Very dangerous for cats: even a little pollen or vase water can cause kidney failure. Do not keep it in a home with cats.'],
  // Bromeliads, orchids and jungle cacti
  ['neoregelia', 'Blushing bromeliad', 'Neoregelia carolinae', 'bromeliad', 10, 45, 'bright indirect', 's', 's', ['neoregelia', 'bromeliad'], []],
  ['flaming-sword', 'Flaming sword', 'Vriesea splendens', 'bromeliad', 10, 45, 'bright indirect', 'u', 'u', ['vriesea', 'painted feather'], ['Lutheria splendens']],
  ['oncidium-orchid', 'Dancing lady orchid', 'Oncidium', 'bromeliad', 7, 14, 'bright indirect', 's', 's', ['oncidium', 'dancing doll orchid'], ['Oncidium flexuosum'], null, 'Water when the potting mix is nearly dry. Wrinkled bulbs at the base mean it is thirsty.'],
  ['cattleya-orchid', 'Cattleya orchid', 'Cattleya', 'bromeliad', 7, 14, 'bright indirect', 's', 's', ['corsage orchid', 'easter cattleya'], ['Cattleya mossiae', 'Cattleya labiata'], null, 'Let the potting mix dry between drinks. It needs brighter light than a moth orchid to flower.'],
  ['orchid-cactus', 'Orchid cactus', 'Epiphyllum oxypetalum', 'bromeliad', 9, 30, 'bright indirect', 'u', 'u', ['queen of the night', 'epiphyllum', 'dutchman’s pipe cactus'], ['Disocactus ackermannii'], null, 'A jungle cactus: water when the top inch is dry, a little less in winter.'],
  ['fishbone-cactus', 'Fishbone cactus', 'Disocactus anguliger', 'bromeliad', 9, 30, 'bright indirect', 'u', 'u', ['zig zag cactus', 'ric rac cactus'], ['Epiphyllum anguliger', 'Selenicereus anthonyanus'], null, 'A jungle cactus: water when the top inch is dry, a little less in winter.'],
  // More succulents and cacti
  ['elephant-bush', 'Elephant bush', 'Portulacaria afra', 'succulent', 14, 60, 'direct', 'u', 'u', ['spekboom', 'dwarf jade', 'elephant food'], []],
  ['ghost-plant', 'Ghost plant', 'Graptopetalum paraguayense', 'succulent', 14, 60, 'direct', 's', 's', ['mother of pearl plant'], ['Sedum weinbergii']],
  ['aeonium', 'Aeonium', 'Aeonium arboreum', 'succulent', 12, 60, 'direct', 'u', 'u', ['tree houseleek', 'black rose', 'zwartkop'], ["Aeonium arboreum 'Zwartkop'"], null, 'It grows in the cooler months and rests in summer: water a little less when it is hot.'],
  ['haworthia-cooperi', "Cooper's haworthia", 'Haworthia cooperi', 'succulent', 14, 60, 'bright indirect', 's', 's', ['window haworthia', 'cushion aloe'], []],
  ['agave', 'Agave', 'Agave americana', 'succulent', 21, 60, 'direct', 'u', 'u', ['century plant', 'american aloe'], ['Agave victoriae-reginae'], 'Not on the ASPCA lists by this name. The sap irritates skin and mouths and the tips are sharp, so treat it as toxic.'],
  ['desert-rose', 'Desert rose', 'Adenium obesum', 'succulent', 14, 30, 'direct', 't', 't', ['adenium', 'impala lily'], [], 'Every part is very toxic, the sap most of all.'],
  ['mother-of-thousands', 'Mother of thousands', 'Kalanchoe daigremontiana', 'succulent', 14, 60, 'bright indirect', 't', 't', ['mexican hat plant', 'alligator plant', 'devil’s backbone'], ['Bryophyllum daigremontianum', 'Kalanchoe tubiflora']],
  ['paddle-plant', 'Paddle plant', 'Kalanchoe luciae', 'succulent', 14, 60, 'direct', 't', 't', ['flapjack plant', 'flapjacks', 'desert cabbage'], ['Kalanchoe thyrsiflora']],
  ['crown-of-thorns', 'Crown of thorns', 'Euphorbia milii', 'cactus', 12, 45, 'direct', 'u', 'u', ['christ plant', 'christ thorn'], ['Euphorbia splendens'], 'Not on the ASPCA lists by this name. The milky sap irritates skin, eyes and mouths, so treat it as toxic.'],
  ['old-man-cactus', 'Old man cactus', 'Cephalocereus senilis', 'cactus', 21, 60, 'direct', 'u', 'u', ['old man of mexico', 'bunny cactus'], []],
  ['bishops-cap-cactus', "Bishop's cap cactus", 'Astrophytum myriostigma', 'cactus', 21, 60, 'direct', 'u', 'u', ['bishop’s hat', 'star cactus', 'bishop’s miter'], ['Astrophytum ornatum']],
  // More ferns and palms
  ['crocodile-fern', 'Crocodile fern', 'Microsorum musifolium', 'fern', 6, 45, 'medium', 'u', 'u', ['crocodyllus fern', 'alligator fern'], ["Microsorum musifolium 'Crocodyllus'"]],
  ['lemon-button-fern', 'Lemon button fern', "Nephrolepis cordifolia 'Duffii'", 'fern', 5, 45, 'medium', 's', 's', ['duffii fern', 'button sword fern', 'little-leaved sword fern'], ['Nephrolepis cordifolia']],
  ['holly-fern', 'Holly fern', 'Cyrtomium falcatum', 'fern', 6, 45, 'medium', 's', 's', ['japanese holly fern'], ['Polystichum falcatum']],
  ['foxtail-fern', 'Foxtail fern', "Asparagus densiflorus 'Myersii'", 'fern', 7, 30, 'bright indirect', 't', 't', ['foxtail asparagus', 'myers fern'], ['Asparagus meyeri'], null, 'Its thick roots store water: let the top inch of soil dry between drinks.'],
  ['plumosa-fern', 'Plumosa fern', 'Asparagus setaceus', 'fern', 6, 30, 'bright indirect', 't', 't', ['lace fern', 'asparagus plumosus', 'climbing asparagus'], ['Asparagus plumosus']],
  ['ribbon-fern', 'Ribbon fern', 'Pteris cretica', 'fern', 5, 45, 'medium', 'u', 'u', ['cretan brake fern', 'table fern', 'brake fern'], ["Pteris cretica 'Albolineata'"]],
  ['bamboo-palm', 'Bamboo palm', 'Chamaedorea seifrizii', 'palm', 9, 45, 'medium', 's', 's', ['reed palm'], ['Chamaedorea erumpens']],
  ['cat-palm', 'Cat palm', 'Chamaedorea cataractarum', 'palm', 7, 45, 'bright indirect', 'u', 'u', ['cascade palm', 'cataract palm'], [], 'Not on the ASPCA lists by this name. Its relatives (parlor and bamboo palm) are non-toxic, but treat it as toxic to be careful.', 'Thirstier than most palms: water when the top inch is dry.'],
  ['pygmy-date-palm', 'Pygmy date palm', 'Phoenix roebelenii', 'palm', 9, 45, 'bright indirect', 's', 's', ['miniature date palm', 'dwarf date palm'], [], 'Listed as non-toxic, but the stems have sharp spines.'],
  ['fishtail-palm', 'Fishtail palm', 'Caryota mitis', 'palm', 8, 45, 'bright indirect', 'u', 'u', ['clustering fishtail palm'], [], 'Not on the ASPCA lists. The fruit and sap irritate skin and mouths, so treat it as toxic.'],
  // More indoor trees
  ['dracaena-warneckii', 'Dracaena Warneckii', "Dracaena fragrans 'Warneckii'", 'cane', 12, 45, 'medium', 't', 't', ['warneckii', 'striped dracaena'], ['Dracaena deremensis']],
  ['gold-dust-dracaena', 'Gold dust dracaena', 'Dracaena surculosa', 'cane', 10, 45, 'bright indirect', 't', 't', ['spotted dracaena', 'japanese bamboo'], ['Dracaena godseffiana']],
  ['false-aralia', 'False aralia', 'Plerandra elegantissima', 'ficus', 8, 30, 'bright indirect', 's', 's', ['spider aralia', 'threadleaf aralia'], ['Dizygotheca elegantissima', 'Schefflera elegantissima']],
  ['ming-aralia', 'Ming aralia', 'Polyscias fruticosa', 'ficus', 9, 30, 'bright indirect', 'u', 'u', ['polyscias'], [], 'Not on the ASPCA lists by this name. A close relative (geranium-leaf aralia) is toxic, so treat it as toxic.'],
  ['japanese-aralia', 'Japanese aralia', 'Fatsia japonica', 'ficus', 7, 30, 'medium', 's', 's', ['fatsia', 'paper plant'], ['Aralia japonica']],
  ['coffee-plant', 'Coffee plant', 'Coffea arabica', 'small', 7, 30, 'bright indirect', 'u', 'u', ['arabica coffee', 'coffee tree'], [], 'The beans and leaves contain caffeine. Treat it as toxic.'],
  ['avocado', 'Avocado tree', 'Persea americana', 'ficus', 7, 30, 'bright indirect', 'u', 'u', ['avocado plant', 'avocado pit'], [], 'The ASPCA lists it as toxic to horses. Treat it as toxic for cats and dogs too, and the pit is a choking risk.', 'Water when the top inch is dry. Pinch out the top to make it branch.'],
  // More leafy houseplants
  ['coleus', 'Coleus', 'Coleus scutellarioides', 'small', 4, 21, 'bright indirect', 't', 't', ['painted nettle', 'flame nettle'], ['Plectranthus scutellarioides', 'Solenostemon scutellarioides']],
  ['baby-tears', "Baby's tears", 'Soleirolia soleirolii', 'small', 3, 30, 'medium', 's', 's', ['mind-your-own-business', 'angel’s tears'], ['Helxine soleirolii'], null, 'Never let it dry out: it wilts fast. Watering from the bottom keeps the mat of leaves fresh.'],
  ['purple-passion', 'Purple passion plant', 'Gynura aurantiaca', 'small', 7, 30, 'bright indirect', 's', 's', ['velvet plant', 'purple velvet plant', 'purple passion vine'], ['Gynura sarmentosa'], null, 'Keep the soil lightly moist and keep water off the fuzzy leaves.'],
  ['bloodleaf', 'Bloodleaf', 'Iresine herbstii', 'small', 5, 30, 'bright indirect', 'u', 'u', ['beefsteak plant', 'chicken gizzard', 'iresine'], []],
  ['turtle-vine', 'Turtle vine', 'Callisia repens', 'small', 7, 30, 'bright indirect', 'u', 'u', ['creeping inch plant', 'pink lady callisia'], [], 'Not on the ASPCA lists by this name. The sap can irritate skin, so treat it as toxic.'],
  ['purple-heart', 'Purple heart', 'Tradescantia pallida', 'small', 8, 30, 'bright indirect', 'u', 'u', ['purple queen', 'setcreasea'], ['Setcreasea purpurea'], 'The sap can irritate skin and mouths.', 'Pinch back long stems; cuttings root easily in water.'],
  ['oyster-plant', 'Oyster plant', 'Tradescantia spathacea', 'small', 8, 30, 'bright indirect', 'u', 'u', ['moses in the cradle', 'boat lily'], ['Rhoeo spathacea', 'Rhoeo discolor'], 'The sap can irritate skin and mouths.', 'Let the top inch of soil dry between drinks.'],
  ['peperomia-hope', 'Peperomia Hope', "Peperomia tetraphylla 'Hope'", 'peperomia', 10, 45, 'bright indirect', 'u', 'u', ['hope peperomia', 'acorn peperomia'], ['Peperomia tetraphylla']],
  ['peperomia-rosso', 'Peperomia Rosso', "Peperomia caperata 'Rosso'", 'peperomia', 10, 45, 'medium', 's', 's', ['rosso', 'emerald ripple rosso'], []],
  ['parallel-peperomia', 'Parallel peperomia', 'Peperomia puteolata', 'peperomia', 10, 45, 'bright indirect', 'u', 'u', ['striped peperomia'], []],
  // More prayer plants and begonias
  ['pinstripe-calathea', 'Pinstripe calathea', 'Goeppertia ornata', 'prayer', 7, 30, 'medium', 's', 's', ['pinstripe plant', 'calathea ornata'], ['Calathea ornata']],
  ['calathea-zebrina', 'Zebra calathea', 'Goeppertia zebrina', 'prayer', 7, 30, 'medium', 's', 's', ['calathea zebrina'], ['Calathea zebrina']],
  ['calathea-white-fusion', 'Calathea White Fusion', "Goeppertia lietzei 'White Fusion'", 'prayer', 6, 30, 'medium', 's', 's', ['white fusion'], ['Calathea lietzei']],
  ['calathea-rufibarba', 'Velvet calathea', 'Goeppertia rufibarba', 'prayer', 7, 30, 'medium', 's', 's', ['furry feather calathea', 'calathea rufibarba'], ['Calathea rufibarba']],
  ['lemon-lime-maranta', 'Lemon Lime prayer plant', "Maranta leuconeura 'Lemon Lime'", 'prayer', 7, 30, 'medium', 'u', 'u', ['lemon lime maranta'], [], 'Not on the ASPCA lists by this name. Its relatives (calatheas) are non-toxic, but treat it as toxic to be careful.'],
  ['wax-begonia', 'Wax begonia', 'Begonia × semperflorens-cultorum', 'begonia', 6, 21, 'bright indirect', 't', 't', ['bedding begonia', 'fibrous begonia'], ['Begonia semperflorens', 'Begonia cucullata']],
  ['eyelash-begonia', 'Eyelash begonia', 'Begonia bowerae', 'begonia', 8, 30, 'bright indirect', 't', 't', ['tiger begonia', 'tiger paws begonia'], ["Begonia bowerae 'Tiger'"]],
  ['rieger-begonia', 'Rieger begonia', 'Begonia × hiemalis', 'begonia', 7, 21, 'bright indirect', 't', 't', ['elatior begonia', 'winter begonia'], ['Begonia × elatior']],
  // More herbs and outdoor pots
  ['bay-laurel', 'Bay laurel', 'Laurus nobilis', 'herb', 7, 45, 'direct', 't', 't', ['bay leaf', 'sweet bay', 'bay tree'], [], null, 'Let the top inch of soil dry between drinks. It grows slowly: pick a few leaves at a time.'],
  ['lemongrass', 'Lemongrass', 'Cymbopogon citratus', 'herb', 3, 30, 'direct', 't', 't', ['lemon grass', 'oil grass'], [], null, 'Thirsty and sun-loving. Cut stalks at the base when they are as thick as a pencil.'],
  ['green-onions', 'Green onions', 'Allium fistulosum', 'herb', 3, 30, 'direct', 't', 't', ['scallions', 'spring onions', 'bunching onion'], ['Allium cepa'], 'Onions and their relatives damage red blood cells in cats and dogs.', 'Snip the green tops and leave the white base: it grows back.'],
  ['miniature-rose', 'Miniature rose', 'Rosa chinensis', 'patio', 3, 14, 'direct', 's', 's', ['mini rose', 'potted rose'], ['Rosa × hybrida'], 'Listed as non-toxic, but the thorns can hurt.', 'Needs a lot of sun and steady water. Snip off faded flowers.'],
  ['calamondin', 'Calamondin orange', 'Citrus × microcarpa', 'patio', 6, 30, 'direct', 't', 't', ['calamondin', 'calamansi', 'miniature orange'], ['Citrus mitis', '× Citrofortunella microcarpa'], null, 'Water deeply when the top inch is dry; bring inside before frost.'],
  ['fig-tree', 'Fig tree', 'Ficus carica', 'patio', 5, 30, 'direct', 't', 't', ['common fig', 'edible fig'], [], 'The sap irritates skin and mouths.', 'Water deeply in summer. It drops its leaves in winter: water very little until spring.'],
  ['olive-tree', 'Olive tree', 'Olea europaea', 'patio', 8, 45, 'direct', 'u', 'u', ['olive'], [], null, 'Likes sun and to dry out a little between drinks. Never leave it standing in water.'],
  ['hydrangea', 'Hydrangea', 'Hydrangea macrophylla', 'patio', 2, 21, 'bright indirect', 't', 't', ['hortensia', 'bigleaf hydrangea', 'mophead hydrangea'], ['Hydrangea arborescens'], null, 'Very thirsty: it wilts quickly in sun. Morning sun and afternoon shade suit it best.'],
  ['impatiens', 'Impatiens', 'Impatiens walleriana', 'patio', 2, 14, 'medium', 's', 's', ['busy lizzie', 'patience plant', 'impatience plant'], ['Impatiens hawkeri'], null, 'A shade flower: keep it out of hot afternoon sun and keep the soil moist.'],
  ['marigold', 'Marigold', 'Tagetes patula', 'patio', 3, 21, 'direct', 'u', 'u', ['french marigold', 'tagetes'], ['Tagetes erecta'], 'The ASPCA lists pot marigold (Calendula) as non-toxic, but not this garden marigold. Its sap can upset stomachs, so treat it as toxic.'],
  ['chrysanthemum', 'Chrysanthemum', 'Chrysanthemum × morifolium', 'patio', 3, 21, 'direct', 't', 't', ['mum', 'garden mum', 'florist’s daisy'], ['Dendranthema × grandiflorum']],
  ['chili-pepper', 'Chili pepper', 'Capsicum annuum', 'patio', 3, 14, 'direct', 't', 't', ['ornamental pepper', 'hot pepper', 'pepper plant'], [], 'The leaves and stems are toxic, and the hot fruit burns mouths.', 'Water evenly and feed often once it flowers.']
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
  tip: 'Water when the top inch of soil is dry, then let the extra drain away.',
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

/* ---------- Plant check-up (v1.8): symptoms, questions, causes, and a small scoring engine ----------
 * Deterministic and explainable: score = sum of the weights of the evidence that is present (symptoms she picked,
 * answers she gave, flags from the app's own records). Negative weights = contradicting evidence. The "why" bullets
 * are the top contributing evidence. Lengths in inches only. Nothing here touches the DOM. */
const DOC_SYMPTOMS = [
  { key: 'yellow', label: 'Yellow leaves' },
  { key: 'tips', label: 'Brown crispy tips or edges' },
  { key: 'spots', label: 'Brown or black spots' },
  { key: 'droop', label: 'Drooping or wilting' },
  { key: 'mushy', label: 'Mushy or dark stem base' },
  { key: 'curl', label: 'Curling leaves' },
  { key: 'pale', label: 'Pale, washed-out leaves' },
  { key: 'leggy', label: 'Leggy, stretched growth' },
  { key: 'drop', label: 'Leaves dropping' },
  { key: 'nogrowth', label: 'No new growth' },
  { key: 'sticky', label: 'Sticky leaves' },
  { key: 'bugs', label: 'White cotton or webbing' },
  { key: 'flies', label: 'Tiny flies around the soil' },
  { key: 'crust', label: 'White crust on the soil' }
];
const DOC_SYMPTOM = Object.fromEntries(DOC_SYMPTOMS.map(s => [s.key, s]));
const DOC_MAX_SYMPTOMS = 3;

// Each option: [value, chip label, sentence used in "Why we think so"]. 'unsure' is added to every question.
const DOC_QUESTIONS = [
  { key: 'waterSource', q: 'What do you usually water it with?', short: 'Water source', rel: {},
    opts: [['tap', 'Straight tap water', 'You use tap water'], ['soft', 'Rain or distilled water', 'You use low-mineral water'], ['other', 'Other or filtered water', null]] },
  { key: 'air', q: 'Is it near a heater or a vent blowing dry air?', short: 'Dry air', rel: {},
    opts: [['yes', 'Yes, close by', 'Dry air blows near the leaves'], ['no', 'No', null]] },
  { key: 'soil', q: 'Push a finger into the soil, 1–2 inches (about to your second knuckle). How does it feel?', short: 'Soil',
    opts: [['dry', 'Dry and dusty', 'The soil is dry an inch or two down'], ['damp', 'Slightly damp', 'The soil is still slightly damp'], ['wet', 'Wet or soggy', 'The soil is wet or soggy']],
    rel: { yellow: 3, droop: 3, mushy: 3, flies: 3, drop: 2, tips: 2, curl: 2, spots: 1, nogrowth: 1 } },
  { key: 'under', q: 'Turn a few leaves over. Anything underneath?', short: 'Under the leaves',
    opts: [['mites', 'Tiny dots or webbing', 'There are tiny dots or webbing under the leaves'], ['cotton', 'Cottony blobs', 'There are cottony blobs on the plant'], ['bumps', 'Brown bumps', 'There are brown bumps on stems or leaves'], ['nothing', 'Nothing there', 'Nothing is hiding under the leaves']],
    rel: { bugs: 5, sticky: 5, spots: 2, pale: 1, curl: 1 } },
  { key: 'smell', q: 'Sniff the soil near the stem. What does it smell like?', short: 'Soil smell',
    opts: [['earthy', 'Earthy, like a forest', 'The soil smells earthy'], ['sour', 'Sour or rotten', 'The soil smells sour or rotten']],
    rel: { mushy: 5, droop: 1, yellow: 1 } },
  { key: 'where', q: 'Which leaves are affected?', short: 'Which leaves',
    opts: [['old', 'Oldest, lowest leaves', 'Only the oldest, lowest leaves are affected'], ['new', 'New growth', 'The new growth is affected'], ['all', 'All over', 'Leaves all over the plant are affected']],
    rel: { yellow: 3, drop: 2, pale: 2, spots: 1 } },
  { key: 'feel', q: 'How do the affected leaves feel?', short: 'Leaf feel',
    opts: [['crispy', 'Crispy', 'The leaves feel crispy'], ['soft', 'Soft or limp', 'The leaves feel soft or limp'], ['normal', 'Normal', 'The leaves feel normal']],
    rel: { droop: 3, tips: 2, curl: 2, yellow: 2, spots: 1 } },
  { key: 'change', q: 'Did anything change in the last month?', short: 'Recent change',
    opts: [['moved', 'Moved it', 'It was moved recently'], ['repotted', 'Repotted', 'It was repotted recently'], ['new', 'Brand new plant', 'It is a brand new plant'], ['fed', 'Fed it recently', 'It was fed recently'], ['nothing', 'Nothing', 'Nothing changed recently']],
    rel: { drop: 3, droop: 2, yellow: 1, nogrowth: 1, curl: 1, crust: 1 } },
  { key: 'light', q: 'How much light does it get?', short: 'Light',
    opts: [['dim', 'Dim room', 'It sits in a dim spot'], ['bright', 'Bright, no direct sun', 'It gets bright light without direct sun'], ['direct', 'Direct sun hits it', 'Direct sun hits it']],
    rel: { leggy: 4, pale: 3, nogrowth: 2, spots: 2, tips: 1 } }
];
DOC_QUESTIONS.forEach(q => q.opts.push(['unsure', 'Not sure', null]));
const DOC_Q = Object.fromEntries(DOC_QUESTIONS.map(q => [q.key, q]));

// Context flags the app can supply (each with its own sentence for "why"), and species traits.
const DOC_FLAGS = ['overdue', 'recent', 'winter', 'growing', 'repotted', 'longPot', 'newPlant', 'fedRecently', 'notFed', 'scanYellow', 'scanBrown',
  'tapWater', 'humidity', 'moveSensitive', 'rotProne'];

const CAUSES = [
  { key: 'overwater', title: 'Too much water', urgency: 'week',
    summary: 'The roots are sitting wet for too long, so they can’t breathe and the leaves suffer.',
    tell: 'The soil is still damp days after watering, the pot feels heavy, and several leaves yellow at once, often soft.',
    steps: ['Skip watering until the top 2 inches of soil are dry.', 'Empty the saucer or cover pot after every watering.', 'Check the pot has a drainage hole.', 'Pull off fully yellow leaves.'],
    ev: { 's:yellow': 3, 's:droop': 1, 's:drop': 1, 's:mushy': 1, 's:flies': 1, 's:spots': 1, 'a:soil=wet': 4, 'a:soil=damp': 2, 'a:soil=dry': -4,
      'a:feel=soft': 2, 'a:feel=crispy': -2, 'a:where=all': 1, 'a:smell=sour': 1, 'c:recent': 2, 'c:overdue': -3, 'c:winter': 1, 'c:rotProne': 1, 'c:scanYellow': 1 } },
  { key: 'underwater', title: 'Too thirsty', urgency: 'today',
    summary: 'The soil dried out completely and the plant is short of water.',
    tell: 'The soil is dry and pulling away from the pot, the pot feels light, and leaves are limp or crispy rather than mushy.',
    steps: ['If the soil is dry 1–2 inches down, water slowly until it runs out of the bottom.', 'If the soil is rock hard, stand the pot in a bowl of water for 20 minutes.', 'Check the soil a day or two sooner next time.'],
    ev: { 's:droop': 3, 's:tips': 2, 's:curl': 2, 's:drop': 1, 's:yellow': 1, 's:mushy': -4, 'a:soil=dry': 4, 'a:soil=wet': -4, 'a:soil=damp': -2,
      'a:feel=crispy': 3, 'a:feel=soft': -1, 'c:overdue': 3, 'c:recent': -2, 'c:scanBrown': 1 } },
  { key: 'rootrot', title: 'Root rot', urgency: 'today',
    summary: 'Roots that stayed wet too long have started to rot. Caught early, the plant can often be saved.',
    tell: 'The stem base is soft or dark, the soil smells sour, and roots are brown and mushy instead of firm and pale.',
    steps: ['Slide it out of the pot and look at the roots.', 'Cut off mushy, dark roots with clean scissors.', 'Repot in fresh, dry potting mix in a pot with a drainage hole.', 'Wait a week before watering lightly.'],
    ev: { 's:mushy': 5, 's:droop': 2, 's:yellow': 1, 's:spots': 1, 'a:soil=wet': 3, 'a:soil=dry': -2, 'a:smell=sour': 5, 'a:smell=earthy': -2, 'a:feel=soft': 1, 'c:rotProne': 1, 'c:winter': 1 } },
  { key: 'lowlight', title: 'Not enough light', urgency: 'week',
    summary: 'It isn’t getting enough light to grow well, so it stretches and fades.',
    tell: 'Long gaps between small leaves, stems leaning toward the window, slow or no growth.',
    steps: ['Move it closer to a window, within about 3 feet.', 'Turn the pot a quarter turn every week.', 'Water a little less while it gets used to the new spot.'],
    ev: { 's:leggy': 5, 's:pale': 3, 's:nogrowth': 2, 's:drop': 1, 's:yellow': 1, 'a:light=dim': 4, 'a:light=direct': -4, 'a:light=bright': -1, 'a:where=old': 1, 'c:winter': 1 } },
  { key: 'sunburn', title: 'Too much direct sun', urgency: 'week',
    summary: 'Strong sun through the glass is scorching the leaves.',
    tell: 'Pale, bleached or brown papery patches on the leaves that face the window.',
    steps: ['Move it a few feet back from the glass, or add a sheer curtain.', 'Leave scorched leaves on for now: they still feed the plant.'],
    ev: { 's:spots': 2, 's:tips': 2, 's:pale': 2, 's:curl': 1, 'a:light=direct': 5, 'a:light=dim': -4, 'a:light=bright': -1, 'a:feel=crispy': 1, 'a:change=moved': 1 } },
  { key: 'humidity', title: 'Dry air', urgency: 'watch',
    summary: 'The air is drier than it likes, so the leaf tips and edges dry out.',
    tell: 'Only the tips and edges are brown and crispy. Worse in winter with the heat on.',
    steps: ['Group it with other plants.', 'Set it on a tray of pebbles and water (pot above the water).', 'Keep it away from heaters and vents.', 'Trim brown tips with clean scissors if they bother you.'],
    ev: { 's:tips': 4, 's:curl': 2, 'a:feel=crispy': 2, 'a:soil=wet': -1, 'c:winter': 2, 'c:humidity': 3, 'a:air=yes': 4, 'a:air=no': -1 } },
  { key: 'cold', title: 'Cold draft', urgency: 'week',
    summary: 'A chilly window or door is giving it a cold shock.',
    tell: 'It drooped or dropped leaves soon after a cold night, often near a door, an open window or cold glass.',
    steps: ['Move it a few feet away from doors and cold glass.', 'Keep it above about 60 °F.', 'Water less until it perks up.'],
    ev: { 's:droop': 2, 's:drop': 2, 's:spots': 1, 's:curl': 1, 'a:feel=soft': 1, 'a:change=moved': 1, 'c:winter': 2, 'c:growing': -1 } },
  { key: 'heat', title: 'Heater or vent nearby', urgency: 'week',
    summary: 'Hot, dry air from a heater or vent is drying it out fast.',
    tell: 'Crispy edges and curling on the side facing a radiator, vent or heater.',
    steps: ['Move it out of the path of the vent or heater.', 'Check the soil more often while the heat is on.'],
    ev: { 's:tips': 2, 's:curl': 2, 's:droop': 1, 's:drop': 1, 'a:feel=crispy': 1, 'a:soil=dry': 1, 'c:winter': 1 } },
  { key: 'salts', title: 'Fertilizer or salt buildup', urgency: 'week',
    summary: 'Minerals from fertilizer or hard water have built up in the soil and burn the roots.',
    tell: 'A white crust on the soil or pot rim, with brown leaf tips.',
    steps: ['Scrape off the white crust.', 'Flush the soil: run water through it for a couple of minutes and let it drain.', 'Feed at half strength, and only in spring and summer.'],
    ev: { 's:crust': 6, 's:tips': 3, 's:spots': 1, 'a:change=fed': 3, 'c:fedRecently': 2, 'c:tapWater': 1 } },
  { key: 'hungry', title: 'Needs feeding', urgency: 'watch',
    summary: 'It has used up the food in its soil.',
    tell: 'Older leaves fade evenly to pale yellow, new leaves come in small, and it hasn’t been fed in months.',
    steps: ['Feed with a balanced houseplant fertilizer at half strength. In winter, wait for spring unless it’s still putting out new leaves.', 'Repeat every 4 weeks in spring and summer.'],
    ev: { 's:pale': 3, 's:yellow': 2, 's:nogrowth': 2, 'a:where=old': 2, 'c:notFed': 2, 'c:fedRecently': -3, 'a:change=fed': -3, 'c:scanYellow': 1, 'c:winter': -2 } },
  { key: 'rootbound', title: 'Outgrown its pot', urgency: 'watch',
    summary: 'The roots have filled the pot, so there’s little soil left to hold water and food.',
    tell: 'Roots poke out of the drainage holes or circle the pot, and it dries out very fast.',
    steps: ['Slide it out and look: lots of circling roots means it’s time.', 'In spring, move it to a pot 1–2 inches wider.', 'Loosen the outer roots gently before repotting.'],
    ev: { 's:nogrowth': 3, 's:droop': 1, 's:yellow': 1, 'a:soil=dry': 1, 'c:longPot': 3, 'c:repotted': -3, 'a:change=repotted': -3 } },
  { key: 'transplant', title: 'Settling in after repotting', urgency: 'watch',
    summary: 'Repotting disturbs the roots. A little sulking afterward is normal.',
    tell: 'Drooping or a few yellow leaves in the weeks after a repot.',
    steps: ['Keep it out of direct sun for a week or two.', 'Water only when the top inch is dry.', 'Don’t feed for a month.'],
    ev: { 's:droop': 2, 's:yellow': 1, 's:drop': 2, 's:curl': 1, 'a:change=repotted': 6, 'c:repotted': 4 } },
  { key: 'moved', title: 'Getting used to a new spot', urgency: 'watch',
    summary: 'A move changes its light and temperature, and some plants drop leaves while they adjust.',
    tell: 'Leaves dropped or yellowed soon after it was moved or brought home.',
    steps: ['Pick one bright spot and leave it there.', 'Keep watering on its usual schedule.', 'Give it 2–4 weeks before changing anything else.'],
    ev: { 's:drop': 3, 's:yellow': 1, 's:droop': 1, 'a:change=moved': 6, 'a:change=new': 4, 'c:newPlant': 3, 'c:moveSensitive': 2 } },
  { key: 'aging', title: 'Old leaves retiring', urgency: 'watch',
    summary: 'Plants let their oldest leaves go as they grow. Nothing is wrong.',
    tell: 'Only one or two of the lowest, oldest leaves turn yellow while new growth looks healthy.',
    steps: ['Wait until the leaf is fully yellow, then pull it off gently.', 'Keep caring for it as usual.'],
    ev: { 's:yellow': 2, 's:drop': 1, 'a:where=old': 4, 'a:where=new': -3, 'a:where=all': -2, 'a:feel=normal': 1, 'a:under=nothing': 1 } },
  { key: 'mites', title: 'Spider mites', urgency: 'today', treat: true, pests: true,
    summary: 'Tiny mites are feeding on the leaves. They spread fast in warm, dry air.',
    tell: 'Fine webbing between leaves and stems, and tiny pale speckles on the leaves.',
    steps: ['Move it away from other plants first.', 'Rinse the leaves, tops and undersides, in the shower.', 'Wipe the leaves with insecticidal soap or diluted neem oil.', 'Repeat every 5–7 days for 3 weeks.'],
    ev: { 's:bugs': 4, 's:spots': 1, 's:pale': 1, 's:curl': 1, 'a:under=mites': 7, 'a:under=cotton': -2, 'a:under=bumps': -2, 'a:under=nothing': -3, 'c:winter': 1, 'c:humidity': 1 } },
  { key: 'mealybugs', title: 'Mealybugs', urgency: 'today', treat: true, pests: true,
    summary: 'Small, fluffy white insects are sucking sap from the plant.',
    tell: 'White cottony blobs in leaf joints and under leaves, sometimes with sticky leaves.',
    steps: ['Move it away from other plants first.', 'Dab each blob with a cotton swab dipped in rubbing alcohol.', 'Spray with insecticidal soap.', 'Check again every week for a month.'],
    ev: { 's:bugs': 4, 's:sticky': 3, 'a:under=cotton': 7, 'a:under=mites': -2, 'a:under=bumps': -1, 'a:under=nothing': -3 } },
  { key: 'scale', title: 'Scale insects', urgency: 'today', treat: true, pests: true,
    summary: 'Small shelled insects are stuck to the stems and leaves, feeding on sap.',
    tell: 'Brown, flat bumps you can scrape off with a fingernail, and sticky leaves below them.',
    steps: ['Move it away from other plants first.', 'Scrape the bumps off with a fingernail or a cotton swab dipped in rubbing alcohol.', 'Wipe the leaves with insecticidal soap.', 'Check again every week for a month.'],
    ev: { 's:sticky': 4, 's:spots': 1, 's:yellow': 1, 'a:under=bumps': 7, 'a:under=cotton': -1, 'a:under=mites': -1, 'a:under=nothing': -3 } },
  { key: 'gnats', title: 'Fungus gnats', urgency: 'week',
    summary: 'Tiny flies are breeding in damp soil. Annoying, but they rarely hurt the plant.',
    tell: 'Small black flies around the soil, more after watering.',
    steps: ['Let the top 2 inches of soil dry out between waterings.', 'Put a yellow sticky trap on a stick in the pot.', 'Water from the bottom for a few weeks.'],
    ev: { 's:flies': 7, 'a:soil=wet': 2, 'a:soil=damp': 1, 'a:soil=dry': -2, 'c:recent': 1 } },
  { key: 'thrips', title: 'Thrips', urgency: 'week', treat: true, pests: true,
    summary: 'Tiny slender insects are scraping the leaf surface.',
    tell: 'Silvery streaks with tiny black dots, and pale or twisted new leaves.',
    steps: ['Move it away from other plants first.', 'Rinse the leaves in the shower.', 'Spray with insecticidal soap or diluted neem oil every 5–7 days for 3 weeks.'],
    ev: { 's:spots': 2, 's:pale': 2, 's:curl': 2, 's:bugs': 1, 'a:under=mites': 2, 'a:where=new': 1, 'a:under=nothing': -2 } },
  { key: 'leafspot', title: 'Leaf spot (fungus or bacteria)', urgency: 'week',
    summary: 'A fungus or bacteria is growing on leaves that stayed wet.',
    tell: 'Brown or black spots, often with a yellow ring, that grow and spread.',
    steps: ['Cut off spotted leaves with clean scissors.', 'Water the soil, not the leaves.', 'Give it a little more space for air to move.'],
    ev: { 's:spots': 5, 's:yellow': 1, 'a:soil=wet': 1, 'a:feel=soft': 1, 'a:light=direct': -2 } },
  { key: 'tapwater', title: 'Tap water sensitivity', urgency: 'watch',
    summary: 'Chlorine, fluoride or minerals in tap water build up in the leaf tips.',
    tell: 'Brown tips even though watering and humidity seem fine. Calatheas, spider plants and dracaenas are prone to it.',
    steps: ['Water with filtered, distilled or rain water.', 'Or let tap water sit out overnight before using it.', 'Flush the soil with plenty of water every few months.'],
    ev: { 's:tips': 4, 's:spots': 1, 's:crust': 2, 'a:feel=crispy': 1, 'c:tapWater': 5, 'a:waterSource=tap': 2, 'a:waterSource=soft': -7 } },
  { key: 'dormancy', title: 'Winter rest', urgency: 'watch',
    summary: 'With short days, most houseplants slow down and rest. That’s normal.',
    tell: 'It’s fall or winter and the plant looks fine otherwise.',
    steps: ['Water less: let more of the soil dry between waterings.', 'Skip feeding until spring.', 'Keep it in its brightest spot.'],
    ev: { 's:nogrowth': 4, 's:yellow': 1, 's:drop': 1, 'c:winter': 1, 'c:growing': -3 } }
];
const CAUSE_BY_KEY = Object.fromEntries(CAUSES.map(c => [c.key, c]));
const URGENCY_LABEL = { today: 'Act today', week: 'This week', watch: 'Just keep an eye on it' };

// Species traits (from care group + a few named species) that the engine and the tips use.
const TRAIT_GROUPS = { tapWater: ['prayer'], humidity: ['prayer', 'fern', 'alocasia'], moveSensitive: ['ficus'], rotProne: ['succulent', 'trailsucc', 'cactus'] };
const TRAIT_KEYS = { tapWater: ['spider-plant', 'peace-lily'], rotProne: ['snake-plant', 'zz-plant'] };
for (const sp of CARE_LIBRARY) {
  sp.traits = {};
  for (const [t, gs] of Object.entries(TRAIT_GROUPS)) if (gs.includes(sp.group)) sp.traits[t] = true;
  for (const [t, ks] of Object.entries(TRAIT_KEYS)) if (ks.includes(sp.key)) sp.traits[t] = true;
  if (sp.group === 'cane' && /dracaena/i.test(sp.botanical || '')) sp.traits.tapWater = true;
}
// A species note shown with the result when a trait matches the top cause.
const TRAIT_TIPS = [
  { trait: 'tapWater', causes: ['tapwater', 'humidity', 'salts'], text: n => `${n} is sensitive to tap water. Filtered or rain water keeps the tips green.` },
  { trait: 'moveSensitive', causes: ['moved', 'transplant', 'cold'], text: n => `${n} is famous for dropping leaves after a move. Leave it in one bright spot and give it a few weeks.` },
  { trait: 'rotProne', causes: ['overwater', 'rootrot', 'gnats'], text: n => `${n} stores water and rots easily. Let the soil dry all the way before watering.` },
  { trait: 'humidity', causes: ['humidity', 'heat', 'mites'], text: n => `${n} loves humid air. A pebble tray or a spot in a bright bathroom helps.` }
];

// Which questions to ask: the most informative ones for the picked symptoms (2–4).
function doctorQuestions(symptoms, flags = {}) {
  const scored = DOC_QUESTIONS.map((q, i) => ({ q, i, s: symptoms.reduce((a, k) => a + (q.rel[k] || 0), 0) })).filter(x => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.q.key).slice(0, 4);
  for (const k of ['soil', 'light']) if (scored.length < 2 && !scored.includes(k)) scored.push(k);
  // Keep the strongest symptom question first and the total at four or fewer.
  let follow;
  if (flags.tapWater && symptoms.some(k => ['tips', 'crust', 'spots'].includes(k))) follow = 'waterSource';
  else if (flags.humidity && symptoms.some(k => ['tips', 'curl'].includes(k))) follow = 'air';
  else if (flags.moveSensitive && symptoms.includes('drop')) follow = 'change';
  else if (flags.rotProne && symptoms.some(k => ['mushy', 'yellow', 'droop'].includes(k))) follow = 'soil';
  if (follow && scored[0] !== follow) return [scored[0], follow, ...scored.slice(1).filter(k => k !== follow)].slice(0, 4);
  return scored;
}

/* diagnose({ symptoms: [keys], answers: { q: value }, flags: { flag: sentence } }) -> ranked causes:
 * [{ key, score, conf: 'Likely'|'Possible'|'Less likely', why: [{ id, w, text }] }], best first, never empty. */
// Context reasons written for the cause they sit under. The log's own sentence is used only where nothing here applies.
// Every cause with a winter weight has its own winter line (the log's "Winter pace is on…" explains none of them well),
// and a trait that supports two causes reads differently under each. tests/doctor-engine.spec.js keeps them all unique.
const CAUSE_WHY = {
  overwater: { 'c:winter': 'Plants drink less in winter, so the soil stays wet longer' },
  rootrot: { 'c:winter': 'Soil stays cold and wet longer in winter, and that’s when roots rot' },
  lowlight: { 'c:winter': 'Winter days are short, so there’s less light' },
  humidity: { 'c:winter': 'Heating dries out the air in winter' },
  cold: { 'c:winter': 'Winter drafts from windows and doors are common' },
  heat: { 'c:winter': 'Heaters and vents run a lot in winter' },
  salts: { 'c:tapWater': 'Plants that are fussy about tap water show mineral buildup early' },
  mites: { 'c:winter': 'Spider mites like dry indoor air in winter', 'c:humidity': 'Plants that love humid air are a favorite of spider mites' },
  dormancy: { 'c:winter': 'Most houseplants slow down and rest through the winter months' }
};
function diagnose({ symptoms = [], answers = {}, flags = {}, fromLog = {} }) {
  const present = new Map(); // evidence id -> sentence
  for (const s of symptoms) if (DOC_SYMPTOM[s]) present.set('s:' + s, `You noticed ${DOC_SYMPTOM[s].label.toLowerCase()}`);
  for (const [qk, v] of Object.entries(answers)) {
    const q = DOC_Q[qk]; const o = q && q.opts.find(x => x[0] === v);
    if (o && o[2]) present.set(`a:${qk}=${v}`, o[2] + (fromLog[qk] ? ' (from your log)' : ''));
  }
  for (const [f, text] of Object.entries(flags)) if (DOC_FLAGS.includes(f) && text) present.set('c:' + f, text);
  const ranked = CAUSES.map((c, order) => {
    let score = 0; const why = [];
    for (const [id, w] of Object.entries(c.ev)) if (present.has(id)) { score += w; if (w > 0) { const own = (CAUSE_WHY[c.key] || {})[id]; why.push(own ? { id, w, text: own, own: true } : { id, w, text: present.get(id) }); } }
    // What she felt in the soil beats every other clue: damp or wet rules out thirst, dry rules out too much water.
    if ((c.key === 'underwater' && ['damp', 'wet'].includes(answers.soil)) || (c.key === 'overwater' && answers.soil === 'dry')) score = Math.min(score, -1);
    // A cause none of her symptoms point to can't win on answers and context alone (1.15.14: sticky leaves + dry soil said "Too thirsty").
    if (!why.some(w => w.id.startsWith('s:'))) score = Math.min(score, 0);
    why.sort((a, b) => b.w - a.w || (a.id < b.id ? -1 : 1));
    return { key: c.key, score, order, why: why.slice(0, 3) };
  }).sort((a, b) => b.score - a.score || a.order - b.order);
  const top = ranked[0], second = ranked[1];
  ranked.forEach((r, i) => {
    r.conf = i === 0 ? (top.score >= 6 && top.score - second.score >= 3 ? 'Likely' : 'Possible')
      : (r.score >= Math.max(3, top.score * 0.6) ? 'Possible' : 'Less likely');
  });
  if (top.key === 'underwater' && answers.soil !== 'dry') top.conf = 'Possible'; // never sure about thirst until the soil was checked
  return ranked;
}

/* ---------- Care plan for this plant (1.15.9) ----------
 * Guide intervals are for a medium plant in a medium pot in the light the species likes. A photo can't show pot
 * size, plant size or age (no scale, no depth, and Pl@ntNet only names the species), so she picks those with one
 * tap and these small, conservative rules adjust the starting schedule. Pure: unit-tested in Node. */
const CARE_LIGHTS = ['low', 'medium', 'bright indirect', 'direct'];
const POT_WATER = { Small: 0.8, Medium: 1, Large: 1.25 };      // small pots dry out faster, big ones hold water longer
function tuneCare(sp, { potSize = '', plantStage = 'medium', light } = {}) {
  const why = [];
  let water = sp.waterEveryDays, gentle = false;
  const pot = POT_WATER[potSize] || 1;
  if (pot !== 1) { water *= pot; why.push(pot < 1 ? 'a small pot dries out faster' : 'a large pot stays damp longer'); }
  const steps = CARE_LIGHTS.indexOf(light) - CARE_LIGHTS.indexOf(sp.light);
  if (CARE_LIGHTS.includes(light) && steps !== 0) {
    if (steps < 0) { water *= 1 - 0.2 * steps; gentle = true; why.push('less light means slower drying and slower growth'); }
    else { water *= 1 - 0.1 * steps; why.push('more light dries the soil sooner'); }
  }
  if (plantStage === 'small') { gentle = true; why.push('a young plant needs gentler feeding'); }
  const feed = sp.feedEveryDays && sp.feedEveryDays * (gentle ? 1.5 : 1);  // feed less often, never stacked
  return {
    waterEveryDays: Math.min(90, Math.max(1, Math.round(water))),
    feedEveryDays: feed ? Math.min(180, Math.max(1, Math.round(feed))) : null,
    why
  };
}
