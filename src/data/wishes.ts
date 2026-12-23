import type { RivalBannerColorFamily } from './names';
import type { MortalRegionTag } from './regions';
import type { WishSource } from '../core/types/unit';

/**
 * Curated offline Firmament Wish & Everyday Origin corpus.
 *
 * All prose is purely narrative and grounded in The Firmament's warm,
 * everyday mortal setting. Supported epilogue tokens:
 * - Wayfarer wishes: `{name}`, `{firstName}`, `{origin}`, `{regionName}`, `{companyName}`
 * - Rival wishes: `{companyName}`, `{regionName}`, `{championUnit}`
 */

export type { WishSource };

export interface WayfarerOriginTemplate {
  readonly id: string;
  readonly label: string;
  /** Compatible MortalRegion tags; empty means universal across all regions. */
  readonly compatibleTags: readonly MortalRegionTag[];
}

export interface WayfarerWishCorpusEntry {
  readonly id: string;
  readonly source: 'corpus';
  readonly regionId: string;
  readonly title: string;
  readonly summary: string;
  readonly epilogue: string;
  readonly worldMark: string;
}

export interface RivalWishCorpusEntry {
  readonly id: string;
  readonly source: 'corpus';
  readonly colorFamily: RivalBannerColorFamily;
  readonly title: string;
  readonly summary: string;
  readonly epilogue: string;
  readonly worldMark: string;
}

// ============================================================================
// 1. Everyday Mortal Craft Origins (20)
// ============================================================================

export const WAYFARER_ORIGINS: readonly WayfarerOriginTemplate[] = Object.freeze([
  { id: 'orchard-tender', label: 'Orchard Tender', compatibleTags: ['valley', 'orchard', 'woodland'] },
  { id: 'millhand', label: 'Millhand', compatibleTags: ['valley', 'agricultural', 'river'] },
  { id: 'water-carrier', label: 'Water-Carrier', compatibleTags: [] },
  { id: 'herbalist-apprentice', label: 'Herbalist Apprentice', compatibleTags: ['woodland', 'herbal', 'glade', 'valley'] },
  { id: 'town-watch-squire', label: 'Town Watch Squire', compatibleTags: ['river', 'market', 'highland', 'watch'] },
  { id: 'apprentice-blacksmith', label: 'Apprentice Blacksmith', compatibleTags: ['mountain', 'forge', 'craft', 'market'] },
  { id: 'ferrymans-mate', label: "Ferryman's Mate", compatibleTags: ['river', 'crossing', 'coastal', 'harbor'] },
  { id: 'lantern-maker', label: 'Lantern-Maker', compatibleTags: ['river', 'market', 'harbor', 'craft'] },
  { id: 'bookbinders-clerk', label: "Bookbinder's Clerk", compatibleTags: ['scholar', 'academy', 'craft'] },
  { id: 'net-mender', label: 'Net-Mender', compatibleTags: ['coastal', 'harbor', 'seafaring', 'river'] },
  { id: 'shepherd', label: 'Shepherd', compatibleTags: ['valley', 'highland', 'ridge', 'mountain'] },
  { id: 'stonecutter', label: 'Stonecutter', compatibleTags: ['highland', 'mountain', 'artisan', 'crossing'] },
  { id: 'bakers-helper', label: "Baker's Helper", compatibleTags: [] },
  { id: 'beekeeper', label: 'Beekeeper', compatibleTags: ['valley', 'orchard', 'glade', 'woodland'] },
  { id: 'weaver', label: 'Loom Weaver', compatibleTags: [] },
  { id: 'trail-scout', label: 'Trail Scout', compatibleTags: ['woodland', 'highland', 'ridge', 'watch'] },
  { id: 'timberwright', label: 'Timberwright', compatibleTags: ['woodland', 'timber', 'craft', 'harbor'] },
  { id: 'scribes-assistant', label: "Scribe's Assistant", compatibleTags: ['scholar', 'academy', 'market'] },
  { id: 'bell-founder-apprentice', label: 'Bell-Founder Apprentice', compatibleTags: ['highland', 'forge', 'artisan', 'watch'] },
  { id: 'clockwork-tinker', label: 'Clockwork Tinker', compatibleTags: ['market', 'craft', 'artisan', 'academy'] }
]);

// ============================================================================
// 2. Curated Wayfarer Wish Corpus (40 entries — 5 per MortalRegion)
// ============================================================================

export const WAYFARER_WISH_CORPUS: readonly WayfarerWishCorpusEntry[] = Object.freeze([
  // --- Millfield (5) ---
  {
    id: 'millfield-orchard-spring',
    source: 'corpus',
    regionId: 'millfield',
    title: 'The High Terrace Spring',
    summary: 'Restore the dry hillside spring that once fed the old apple terraces above Millfield.',
    epilogue:
      'Guided by your Cosmic Sprite, the Falling Star descends to {name}. Returning down the starlight ramps to {regionName}, the former {origin} wakes at dawn to hear clear water spilling once more down the mossy stone runnels, turning the upper orchard terraces white with blossom by spring.',
    worldMark: 'The hillside springs above Millfield run clear again, reviving the upper apple terraces.'
  },
  {
    id: 'millfield-grain-wheel',
    source: 'corpus',
    regionId: 'millfield',
    title: 'The Cedar Millwheel',
    summary: 'Mend the warped river-mill gearwheel before the autumn harvest wagons arrive.',
    epilogue:
      'As your Sprite illuminates {name}, starlight settles warmly over the plans carried from home. Back in {regionName}, the great cedar millwheel turns without a groan or shudder, grinding golden flour through the harvest dusk while neighbors share warm cider beside the sluice.',
    worldMark: "Millfield's old cedar grain mill turns steady and true through every harvest."
  },
  {
    id: 'millfield-grandmothers-sight',
    source: 'corpus',
    regionId: 'millfield',
    title: 'Clear Eyes for Autumn',
    summary: 'Lift the creeping mist from my grandmother’s eyes so she can read her seed ledger again.',
    epilogue:
      'Your Sprite carries the Falling Star’s warmth straight to {name}. When {firstName} steps back onto the lane in {regionName}, Grandmother opens the garden gate with bright, unclouded eyes—pointing out every finch in the hedgerow before brewing a pot of clover tea.',
    worldMark: 'The eldest seed-keeper of Millfield reads the valley ledgers again with clear, bright eyes.'
  },
  {
    id: 'millfield-clover-hives',
    source: 'corpus',
    regionId: 'millfield',
    title: 'The Returning Swarms',
    summary: 'Call healthy honeybee swarms back to the quiet clover meadows along the south brook.',
    epilogue:
      'With the Favor guided gently to {name}, a hush of summer warmth lingers on the breeze. By late April in {regionName}, golden bees hum thick over the white clover banks, filling every straw skep along the brook with fragrant wildflower honey.',
    worldMark: 'Prosperous honeybee swarms fill the clover meadows of Millfield with golden song.'
  },
  {
    id: 'millfield-storm-barn',
    source: 'corpus',
    regionId: 'millfield',
    title: 'The Commons Barn Roof',
    summary: 'Raise stout, dry rafters over the village commons barn before the winter rains begin.',
    epilogue:
      'The Falling Star answers the quiet hope of {name}. Returning to {regionName} with stories of {companyName}, {firstName} finds the commons barn roofed in seasoned oak shingles—warm, dry, and ready for a whole valley of winter dances and stored hay.',
    worldMark: 'A sturdy oak-shingled commons barn shelters Millfield through the winter rains.'
  },

  // --- Riverbend (5) ---
  {
    id: 'riverbend-stone-span',
    source: 'corpus',
    regionId: 'riverbend',
    title: 'The Old Footbridge Span',
    summary: 'Settle the cracked central arch of Riverbend’s east footbridge so market carts cross safely.',
    epilogue:
      'Your Sprite guides the starlight to {name}, honoring a humble wish from the riverbank. Back in {regionName}, the east arch locks tight as quarried bedrock, carrying bakers’ barrows and laughing schoolchildren across the current without a single loose pebble.',
    worldMark: "Riverbend's east stone footbridge stands seamless and safe for every crossing."
  },
  {
    id: 'riverbend-fog-lanterns',
    source: 'corpus',
    regionId: 'riverbend',
    title: 'The River-Fog Beacons',
    summary: 'Keep the riverside oil-lanterns burning bright through Riverbend’s thick autumn fogs.',
    epilogue:
      'Starlight wraps around the quiet lantern of {name}. When {firstName} returns to {regionName}, the brass dock lamps glow with a calm, steady amber flame that parts the thickest autumn mist, guiding every late ferryman cleanly to the pilings.',
    worldMark: 'Amber dock lanterns burn clear through the deepest autumn fogs along Riverbend.'
  },
  {
    id: 'riverbend-sisters-apprenticeship',
    source: 'corpus',
    regionId: 'riverbend',
    title: 'A Place at the Bench',
    summary: 'Secure honest tools and a master’s seat for my younger sister in the cooper’s guild.',
    epilogue:
      'The Falling Star’s Favor settles warmly upon {name}. Back on the cobbled wharf of {regionName}, {firstName}’s sister stands proudly beside her own cedar workbench—a set of balanced drawknives gleaming under the awning as her first oak cask holds water tight.',
    worldMark: 'A gifted young cooper opens her bench along the bustling wharves of Riverbend.'
  },
  {
    id: 'riverbend-silt-channel',
    source: 'corpus',
    regionId: 'riverbend',
    title: 'The Clear Ferry Ford',
    summary: 'Clear the shifting sandbar that leaves Riverbend’s shallow ferries stranded every August.',
    epilogue:
      'Your Cosmic Sprite illuminates {name}, and the Conjunction’s grace answers with gentle power. Down in {regionName}, the summer current carves a smooth, deep ribbon past the willow bend, letting barges glide freely from bank to bank all season long.',
    worldMark: 'A deep, clear summer channel keeps Riverbend ferries moving without grounding.'
  },
  {
    id: 'riverbend-market-well',
    source: 'corpus',
    regionId: 'riverbend',
    title: 'The Square’s Cold Well',
    summary: 'Sweeten the brackish market-square well so travelers always find cool drinking water.',
    epilogue:
      'As the Favor rests on {name}, the memory of dusty noon markets softens into cool twilight. In {regionName}, the first bucket hauled from the square’s stone well rises crystal-clear and sweet, drawing cheers from drovers and stall-keepers alike.',
    worldMark: "Riverbend's market-square well pours crisp, sweet water for townsfolk and travelers."
  },

  // --- Oakhaven (5) ---
  {
    id: 'oakhaven-damp-archive',
    source: 'corpus',
    regionId: 'oakhaven',
    title: 'The Dry Folio Vault',
    summary: 'Banish the creeping damp from Oakhaven’s parish library before the oldest folios fade.',
    epilogue:
      'Your Sprite guides the Falling Star to {name}. Returning to the shaded squares of {regionName}, {firstName} unlocks the vaulted reading room to smell crisp cedar and dry vellum—every faded herbarium and songbook restored sharp and legible for generations to come.',
    worldMark: "Oakhaven's parish archive rests dry and crisp, its oldest folios saved from damp."
  },
  {
    id: 'oakhaven-mentor-fever',
    source: 'corpus',
    regionId: 'oakhaven',
    title: 'Master Wren’s Quiet Recovery',
    summary: 'Ease the lingering winter cough keeping my old workshop mentor bedridden.',
    epilogue:
      'The Falling Star’s gentle light embraces {name}. When the former {origin} walks up the mossy steps in {regionName}, the workshop shutters stand flung wide—Master Wren laughing over a fresh kettle, breath easy and hands steady once more.',
    worldMark: 'A beloved Oakhaven master heals from a long winter illness and reopens the workshop.'
  },
  {
    id: 'oakhaven-white-oak',
    source: 'corpus',
    regionId: 'oakhaven',
    title: 'The Square’s Old Oak',
    summary: 'Heal the lightning-split heartwood of the ancient white oak shading Oakhaven’s green.',
    epilogue:
      'Guided by your Sprite, starlight blesses the earnest wish of {name}. By midsummer in {regionName}, pale new bark knits cleanly across the lightning scar, and children spread picnic blankets beneath a thick canopy of whispering green leaves.',
    worldMark: "Oakhaven's ancient square oak knits whole, shading the green in lush green leaves."
  },
  {
    id: 'oakhaven-music-hall',
    source: 'corpus',
    regionId: 'oakhaven',
    title: 'The Warmth of the Strings',
    summary: 'Restore the cracked soundboard of Oakhaven’s community lute-and-fiddle room.',
    epilogue:
      'The Conjunction answers the quiet melody carried by {name}. Back in {regionName}, the timbered gathering hall rings clear and warm once again, its autumn evening reels carrying down the lantern-lit lanes until midnight.',
    worldMark: 'Clear evening music drifts once more from Oakhaven’s timbered gathering hall.'
  },
  {
    id: 'oakhaven-ink-spring',
    source: 'corpus',
    regionId: 'oakhaven',
    title: 'The Scribes’ Ink-Gall Grove',
    summary: 'Nurture the blight-struck oak saplings that supply Oakhaven’s bookbinders with ink and bark.',
    epilogue:
      'As the Falling Star graces {name}, gentle starlight echoes down to the woodland border. Across {regionName}, young oaks shoot straight and silver-barked, promising apprentices steady ink, sturdy covers, and unhurried craft for decades ahead.',
    worldMark: 'Healthy young oak groves flourish along Oakhaven’s edge for its scribes and binders.'
  },

  // --- Tidewater (5) ---
  {
    id: 'tidewater-calm-shoals',
    source: 'corpus',
    regionId: 'tidewater',
    title: 'Calm Tides for the Skiffs',
    summary: 'Grant steady winds and gentle swells for Tidewater’s winter fishing fleet.',
    epilogue:
      'Your Cosmic Sprite guides the Falling Star’s Favor to {name}. Returning to the salt air of {regionName}, {firstName} watches the dawn fleet round the headland under fair winds, every cedar skiff riding low with silver herring and safe homecomings.',
    worldMark: 'Kind swells and steady breezes carry Tidewater’s fishing skiffs safely to port.'
  },
  {
    id: 'tidewater-beacon-lens',
    source: 'corpus',
    regionId: 'tidewater',
    title: 'The Headland Glass',
    summary: 'Fuse the sea-cracked glass lens in Tidewater’s outer headland beacon tower.',
    epilogue:
      'Starlight answers the steady heart of {name}. High above the cliffs of {regionName}, the beacon lens gleams flawless and whole, sweeping a clean golden beam three leagues across the dark surf so no mariner mistakes the reef.',
    worldMark: 'Tidewater’s headland beacon shines unbroken three leagues across the outer reef.'
  },
  {
    id: 'tidewater-missing-brother',
    source: 'corpus',
    regionId: 'tidewater',
    title: 'Safe Harbor for the Swallow',
    summary: 'Bring my brother’s overdue coastal packet boat safely back through the western squalls.',
    epilogue:
      'The Falling Star warms the quiet prayer of {name}. Not three mornings after {firstName} steps back onto the jetty in {regionName}, a familiar patched sail rounds the breakwater—crew cheering, hull sound, and family reunited beside the harbor steps.',
    worldMark: 'The overdue packet boat Swallow rounds Tidewater’s breakwater safe and whole.'
  },
  {
    id: 'tidewater-jetty-pilings',
    source: 'corpus',
    regionId: 'tidewater',
    title: 'The Cedar Breakwater',
    summary: 'Strengthen the storm-loosened timber pilings shielding Tidewater’s south boatyard.',
    epilogue:
      'Guided by your Sprite, celestial warmth settles onto {name}’s wish. Down in {regionName}, the south breakwater stands braced against the heaviest autumn tides, keeping skiffs snug in their slips while shipwrights plane sweet cedar planks ashore.',
    worldMark: 'The south breakwater at Tidewater holds firm against autumn gales.'
  },
  {
    id: 'tidewater-salt-pans',
    source: 'corpus',
    regionId: 'tidewater',
    title: 'The Sunlit Salt Flats',
    summary: 'Clear the kelp-choked sluices feeding Tidewater’s coastal salt-drying pans.',
    epilogue:
      'The Conjunction grants the practical dream of {name}. When {firstName} returns to {regionName}, bright sun sparkles across clean tidal pans, yielding crisp white sea-salt that keeps the cove’s smokehouses and inland wagons well supplied.',
    worldMark: 'Tidewater’s coastal salt pans gleam clear and productive beneath the sea breeze.'
  },

  // --- Suncrest (5) ---
  {
    id: 'suncrest-bell-tower',
    source: 'corpus',
    regionId: 'suncrest',
    title: 'The Dawn Bell of Suncrest',
    summary: 'Recast the storm-shattered brass bell that once called Suncrest’s highland shepherds home.',
    epilogue:
      'Your Sprite guides the Falling Star’s Favor straight to {name}. Back on the sunlit ridge of {regionName}, a gleaming new brass bell swings in the stone belfry—its clear, warm note carrying miles across the heather whenever mist rolls in.',
    worldMark: 'A clear-voiced brass bell rings once more from the ridge tower of Suncrest.'
  },
  {
    id: 'suncrest-caravan-wayhouse',
    source: 'corpus',
    regionId: 'suncrest',
    title: 'The Pass Wayhouse Hearth',
    summary: 'Rebuild the snow-collapsed stone roof of the traveler’s shelter along the north ridge.',
    epilogue:
      'Starlight answers the generous hope of {name}. Along the windswept pass above {regionName}, the stone wayhouse stands whole with dry kindling stacked inside, offering warm broth and sheltered sleep to every merchant caught by early sleet.',
    worldMark: 'The north pass wayhouse above Suncrest stands roofed and warm for highland travelers.'
  },
  {
    id: 'suncrest-flock-pastures',
    source: 'corpus',
    regionId: 'suncrest',
    title: 'Sweet Grass on the Ridge',
    summary: 'Bring early green thaw to the frost-bitten highland pastures so the spring lambs thrive.',
    epilogue:
      'As the Favor shines on {name}, gentle warmth lingers in the wake of {companyName}’s triumph. Across the slopes of {regionName}, bright thyme and sweet fescue sprout weeks ahead of schedule, carpeting the ridges for healthy, leaping spring flocks.',
    worldMark: 'Early green pastures bloom across the Suncrest highlands for the spring flocks.'
  },
  {
    id: 'suncrest-watch-beacons',
    source: 'corpus',
    regionId: 'suncrest',
    title: 'The Three Ridge Cairns',
    summary: 'Reset the frost-heaved stone cairns marking the safe trail down Suncrest’s eastern scree.',
    epilogue:
      'Your Cosmic Sprite lifts the wish of {name} into the falling starlight. Returning to {regionName}, the former {origin} walks a crisp, unmistakable line of tall stacked cairns—each capped with pale quartz that catches the twilight for every traveler.',
    worldMark: 'Quartz-capped trail cairns clearly mark the eastern scree path down from Suncrest.'
  },
  {
    id: 'suncrest-fathers-knee',
    source: 'corpus',
    regionId: 'suncrest',
    title: 'Easy Steps Up the Terrace',
    summary: 'Take the sharp winter ache from my father’s old climbing knee so he can tend the hilltop vines.',
    epilogue:
      'The Falling Star’s quiet blessing warms the heart of {name}. Back in {regionName}, {firstName} climbs the sunlit stone steps side by side with Father—no cane needed, just pruning shears in hand and easy laughter over the terraced vines.',
    worldMark: 'Suncrest’s terraced hillside vines thrive under the steady hands of a healed grower.'
  },

  // --- Silverleaf (5) ---
  {
    id: 'silverleaf-moonmint-glade',
    source: 'corpus',
    regionId: 'silverleaf',
    title: 'The Moonmint Clearing',
    summary: 'Coax rare healing moonmint back to the shaded glades of Silverleaf.',
    epilogue:
      'Guided by your Sprite, the Falling Star answers {name}. Beneath the canopy of {regionName}, silver-veined moonmint unfolds beside every mossy brook, filling apothecary baskets with soothing tea for fevers across three neighboring valleys.',
    worldMark: 'Rare healing moonmint flourishes once more in the shaded glades of Silverleaf.'
  },
  {
    id: 'silverleaf-moss-spring',
    source: 'corpus',
    regionId: 'silverleaf',
    title: 'The Singing Hollow Brook',
    summary: 'Unstop the fallen shale choking Silverleaf’s fern-lined bathing spring.',
    epilogue:
      'The Favor settles gently upon {name}. Returning to {regionName}, {firstName} hears the hollow brook singing again over smooth slate, its cool mineral water pooling clear beneath silver birches where travelers rest weary feet.',
    worldMark: 'Silverleaf’s fern-lined hollow spring flows clear and cool over smooth slate.'
  },
  {
    id: 'silverleaf-apothecaries-notes',
    source: 'corpus',
    regionId: 'silverleaf',
    title: 'The Lost Herb-Book',
    summary: 'Recover the scattered pages of Aunt Linnea’s woodland poultice notebook.',
    epilogue:
      'Starlight illuminates the fond wish of {name}. In a dry cedar hollow near {regionName}, the missing linen-bound pages turn up unstained and complete, preserving a lifetime of gentle woodland remedies for every new apprentice.',
    worldMark: 'Aunt Linnea’s complete woodland poultice book rests safely in Silverleaf’s clinic.'
  },
  {
    id: 'silverleaf-footpath-lanterns',
    source: 'corpus',
    regionId: 'silverleaf',
    title: 'Glow-Moss on the Trail',
    summary: 'Coax harmless pale glow-moss back along the twilight footpaths linking Silverleaf’s cottages.',
    epilogue:
      'Your Sprite guides the Falling Star’s warmth to {name}. At dusk in {regionName}, a soft blue-green shimmer traces the mossy roots beside every winding path, letting neighbors walk home after supper without stumbling once.',
    worldMark: 'Gentle twilight glow-moss lights the woodland footpaths between Silverleaf cottages.'
  },
  {
    id: 'silverleaf-rowan-nursery',
    source: 'corpus',
    regionId: 'silverleaf',
    title: 'The Silver Rowan Grove',
    summary: 'Help the wind-felled rowan clearing sprout straight, vigorous saplings.',
    epilogue:
      'The Conjunction’s grace rewards {name}’s patient care. Across the sunlit clearing in {regionName}, dozens of slender silver-leafed rowans take firm root, sheltering songbirds and weaving a bright new canopy over the trail.',
    worldMark: 'A bright nursery of young silver rowans takes root across Silverleaf’s windfall glade.'
  },

  // --- Cedar Crest (5) ---
  {
    id: 'cedar-crest-orrery',
    source: 'corpus',
    regionId: 'cedar-crest',
    title: 'The Brass Sky-Orrery',
    summary: 'Align the jammed brass gears of Cedar Crest’s hillside teaching orrery.',
    epilogue:
      'Your Cosmic Sprite guides the Falling Star to {name}. Up in the cedar-scented courtyard of {regionName}, the brass planets glide on silent bearings once again, delighting young students who trace the constellations at dusk.',
    worldMark: 'Cedar Crest’s brass courtyard orrery turns smoothly under the twilight sky.'
  },
  {
    id: 'cedar-crest-cistern',
    source: 'corpus',
    regionId: 'cedar-crest',
    title: 'The Terrace Rain-Cistern',
    summary: 'Seal the hairline cracks draining Cedar Crest’s hilltop stone rain-cistern.',
    epilogue:
      'Starlight answers the steady wish of {name}. When {firstName} climbs home to {regionName}, the great terrace cistern brims cool and still beneath its arched roof, keeping the study gardens and kitchens watered through the driest July.',
    worldMark: 'Cedar Crest’s stone terrace cistern holds sweet rainwater through high summer.'
  },
  {
    id: 'cedar-crest-woodshop-kiln',
    source: 'corpus',
    regionId: 'cedar-crest',
    title: 'The Seasoned Timber Yard',
    summary: 'Protect our family’s cedar drying shed from the creeping hill-rot.',
    epilogue:
      'The Falling Star blesses the honest labor of {name}. Back on the fragrant slopes of {regionName}, the drying shed smells purely of clean resin and warm sun—every stacked board straight, sound, and prized by joiners down the valley.',
    worldMark: 'Dry, aromatic cedar beams season true in Cedar Crest’s hillside timber yards.'
  },
  {
    id: 'cedar-crest-scholarship',
    source: 'corpus',
    regionId: 'cedar-crest',
    title: 'Open Desks at the Hall',
    summary: 'Endow two free candle-and-slate seats so farm-born youngsters can study at Cedar Crest.',
    epilogue:
      'Your Sprite carries the Favor’s radiance straight to {name}. In the autumn term at {regionName}, two wide-eyed valley children sit at freshly oiled oak desks, sharpening chalk and sketching stars beside their new classmates.',
    worldMark: 'Two open study seats welcome valley children into Cedar Crest’s hillside halls.'
  },
  {
    id: 'cedar-crest-observatory-dome',
    source: 'corpus',
    regionId: 'cedar-crest',
    title: 'The Starlight Shutters',
    summary: 'Free the rusted iron track of Cedar Crest’s old wooden stargazing shutters.',
    epilogue:
      'Guided by your Sprite, the Favor answers {name}. That very first clear evening back in {regionName}, the cedar shutters roll wide with a quiet sigh, opening the whole sweep of the Firmament to cheering apprentices below.',
    worldMark: 'Cedar Crest’s observatory shutters glide wide to the stars once more.'
  },

  // --- Highland (5) ---
  {
    id: 'highland-village-forge',
    source: 'corpus',
    regionId: 'highland',
    title: 'The Steady Bellows',
    summary: 'Restore an even, clean draft to Highland’s soot-choked communal smithy chimney.',
    epilogue:
      'Your Cosmic Sprite guides the Falling Star to {name}. Back in the slate-roofed hamlet of {regionName}, the communal forge draws bright and smokeless, turning out crisp plowshares, horseshoe nails, and warm iron kettles before frost.',
    worldMark: 'Highland’s communal forge draws clean and bright through the mountain chill.'
  },
  {
    id: 'highland-wool-dyehouse',
    source: 'corpus',
    regionId: 'highland',
    title: 'The Saffron Dye-Vats',
    summary: 'Bring clear, iron-free water back to Highland’s hillside wool-washing troughs.',
    epilogue:
      'The Falling Star’s Favor shines warmly on {name}. Returning to {regionName}, the former {origin} sees bolts of thick highland wool drying bright amber and cobalt along the stone walls—vivid, soft, and treasured at every lowland fair.',
    worldMark: 'Clear washing troughs keep Highland’s woven wool bright as autumn sunlight.'
  },
  {
    id: 'highland-slate-stair',
    source: 'corpus',
    regionId: 'highland',
    title: 'The Quarry Steps',
    summary: 'Brace the loose slate steps linking Highland’s upper cottages to the bakery square.',
    epilogue:
      'Starlight answers the thoughtful wish of {name}. Back home in {regionName}, wide, level flagstones climb the hillside with a sturdy ash handrail—making winter bread runs easy for elders and children alike.',
    worldMark: 'Level flagstones and an ash handrail secure Highland’s steep hillside steps.'
  },
  {
    id: 'highland-hearth-peat',
    source: 'corpus',
    regionId: 'highland',
    title: 'Warm Hearths Until Thaw',
    summary: 'Keep the highland fuel-sheds dry and abundant through the longest mountain winter.',
    epilogue:
      'Your Sprite illuminates the quiet devotion of {name}. All winter in {regionName}, fragrant juniper smoke curls from every slate chimney, and neighbors linger late over roasted chestnuts without ever rationing a single log.',
    worldMark: 'Abundant, dry winter hearths keep every Highland cottage warm until spring thaw.'
  },
  {
    id: 'highland-fiddle-heirloom',
    source: 'corpus',
    regionId: 'highland',
    title: 'The Mountain Songbook',
    summary: 'Help my deafened uncle feel the clear resonance of our village’s solstice bells again.',
    epilogue:
      'The Conjunction’s gentle magic answers {name}. On solstice eve in {regionName}, {firstName} watches Uncle’s face light up with tears of joy as the low bronze chimes hum clear and vibrant across the stone courtyard.',
    worldMark: 'Solstice chimes ring with renewed clarity across the stone courtyards of Highland.'
  }
]);

export const WAYFARER_WISHES_BY_ID: Readonly<Record<string, WayfarerWishCorpusEntry>> = Object.freeze(
  Object.fromEntries(WAYFARER_WISH_CORPUS.map((entry) => [entry.id, entry]))
);

// ============================================================================
// 3. Curated Collective Rival Company Wish Corpus (15 entries — 5 per family)
// ============================================================================

export const RIVAL_WISH_CORPUS: readonly RivalWishCorpusEntry[] = Object.freeze([
  // --- Crimson: Civic Watches & Freeblades (5) ---
  {
    id: 'rival-crimson-floodgate-bridge',
    source: 'corpus',
    colorFamily: 'crimson',
    title: 'The Floodgate Crossing',
    summary: 'Rebuild the storm-washed stone crossing guarding the roads into their home province.',
    epilogue:
      '{companyName} claimed the Falling Star’s Favor with honor, and their Sprite guided its light homeward. Led by {championUnit}, the company returned to {regionName} to see the washed-out stone crossing raised broad and true—safe for every harvest cart and traveler below.',
    worldMark: '{companyName} restored the great stone crossing of {regionName}.'
  },
  {
    id: 'rival-crimson-winter-beacons',
    source: 'corpus',
    colorFamily: 'crimson',
    title: 'The Watch-Hill Beacons',
    summary: 'Relight the weather-worn signal lanterns guiding snowbound travelers along the border roads.',
    epilogue:
      'Standing atop the Conjunction, {companyName} asked not for glory, but for safe roads home. With {championUnit} bearing the Favor down to {regionName}, warm watch-beacons kindled along every ridge turn, keeping winter travelers out of the drifts.',
    worldMark: 'Warm road beacons lit by {companyName} watch over {regionName}’s winter passes.'
  },
  {
    id: 'rival-crimson-town-cistern',
    source: 'corpus',
    colorFamily: 'crimson',
    title: 'The Dry-Season Cistern',
    summary: 'Fill the weathered town cisterns so no summer drought parches their home’s outer farms.',
    epilogue:
      'Though {companyName} took the crown this Conjunction, their heartfelt wish blessed every hearth below. Returning alongside {championUnit}, they celebrated as {regionName}’s stone cisterns brimmed clear and cool through the warmest months.',
    worldMark: '{companyName} renewed the dry-season water cisterns across {regionName}.'
  },
  {
    id: 'rival-crimson-shelter-hall',
    source: 'corpus',
    colorFamily: 'crimson',
    title: 'The Bannerguard Commons',
    summary: 'Raise a warm public refuge hall for storm-displaced families and weary road-folk.',
    epilogue:
      'When the Falling Star descended to {companyName}, {championUnit} raised their pennant in salute to all contenders before carrying the blessing to {regionName}. By autumn, a welcoming stone refuge hall stood open with glowing hearths for anyone in need.',
    worldMark: 'A welcoming public refuge hall opened in {regionName} through {companyName}’s Favor.'
  },
  {
    id: 'rival-crimson-bell-watch',
    source: 'corpus',
    colorFamily: 'crimson',
    title: 'The Harbor-and-Road Chimes',
    summary: 'Restore the clear warning bells that keep watch over sudden squalls and rockslides.',
    epilogue:
      '{companyName} earned the Falling Star’s Favor in spirited contest. Guided home by {championUnit}, their wish set freshly cast warning chimes ringing bright over {regionName}, giving every traveler fair notice whenever rough weather gathers.',
    worldMark: 'Clear weather-watch chimes guard the roads and trails of {regionName}.'
  },

  // --- Teal: Craft Guilds, Wardens & Voyagers (5) ---
  {
    id: 'rival-teal-sluice-mill',
    source: 'corpus',
    colorFamily: 'teal',
    title: 'The Artisans’ Sluice-Gate',
    summary: 'Build a balanced oak-and-brass sluice-gate to power their region’s workshops cleanly.',
    epilogue:
      '{companyName} climbed highest across the Living Pyramid and turned the Falling Star’s Favor toward quiet ingenuity. With {championUnit} leading the procession back to {regionName}, a graceful sluice-gate steadied the millrace for weavers, smiths, and joiners alike.',
    worldMark: '{companyName}’s brass-bound sluice-gate powers the craft workshops of {regionName}.'
  },
  {
    id: 'rival-teal-safe-passage',
    source: 'corpus',
    colorFamily: 'teal',
    title: 'Fair Winds for the Fleet',
    summary: 'Calm the shifting shoals and squall-lines facing their hometown’s voyagers and couriers.',
    epilogue:
      'Accepting the Falling Star’s Favor with a cheerful toast, {companyName}—led by {championUnit}—carried calm celestial breezes back to {regionName}. All season, returning barges and trail caravans arrived ahead of schedule with dry packs and smiling crews.',
    worldMark: 'Steady fair winds and calm crossings bless {regionName}’s couriers and voyagers.'
  },
  {
    id: 'rival-teal-living-grove',
    source: 'corpus',
    colorFamily: 'teal',
    title: 'The Warden’s Greenbelt',
    summary: 'Replant the storm-felled timber belt sheltering their valley’s soil and woodland trails.',
    epilogue:
      'Even in rival triumph, the Firmament’s blessing lifted the whole realm below. {championUnit} and {companyName} returned to {regionName} to find miles of storm-scarred hillside alive with hardy saplings, sweet clover, and clear woodland streams.',
    worldMark: 'A thriving young timber greenbelt shelters {regionName} thanks to {companyName}.'
  },
  {
    id: 'rival-teal-guild-kilns',
    source: 'corpus',
    colorFamily: 'teal',
    title: 'The Bright Lantern-Kilns',
    summary: 'Restore the cracked glassworks and communal kilns that sustain their guild’s apprentices.',
    epilogue:
      'With the Falling Star’s Favor resting beneath their teal banner, {companyName} walked down the starlight ramps beside {championUnit}. Back in {regionName}, the communal glass kilns glowed warm and steady, training a fresh generation of craftspeople.',
    worldMark: 'Communal glassworks and apprentice kilns burn bright once more in {regionName}.'
  },
  {
    id: 'rival-teal-trail-bridges',
    source: 'corpus',
    colorFamily: 'teal',
    title: 'The Suspension Footpaths',
    summary: 'Mend the woven-rope and cedar bridges linking remote craft hamlets across the gorge.',
    epilogue:
      '{companyName}’s resourceful victory bore immediate fruit in the mortal world. Following {championUnit} home to {regionName}, neighbors rejoiced as sturdy cedar footbridges knit isolated hamlets back together before the first autumn frost.',
    worldMark: 'Cedar footbridges built by {companyName} reconnect the outlying hamlets of {regionName}.'
  },

  // --- Violet: Academies & Arcane Circles (5) ---
  {
    id: 'rival-violet-herbarium',
    source: 'corpus',
    colorFamily: 'violet',
    title: 'The Open Herbarium',
    summary: 'Restore a storm-damaged apothecary archive and share its remedies freely with every town.',
    epilogue:
      'Claiming the Falling Star’s Favor with graceful humility, {companyName} and {championUnit} brought its light home to {regionName}. There, the restored herbarium opened its cedar doors to every villager, turning forgotten notes into everyday healing.',
    worldMark: '{companyName} restored {regionName}’s open herbarium for all neighboring towns.'
  },
  {
    id: 'rival-violet-starlight-school',
    source: 'corpus',
    colorFamily: 'violet',
    title: 'The Twilight Schoolhouse',
    summary: 'Light and warm a free village schoolhouse where apprentices of all walks may learn.',
    epilogue:
      'When {companyName} earned the Conjunction’s blessing, {championUnit} shared a final cup of chicory tea at the Nexus before descending to {regionName}. By first frost, a bright new schoolhouse welcomed eager youngsters with slates, primers, and warm stoves.',
    worldMark: 'A warm, open schoolhouse welcomes new learners across {regionName}.'
  },
  {
    id: 'rival-violet-botanical-terrace',
    source: 'corpus',
    colorFamily: 'violet',
    title: 'The Bellflower Conservatory',
    summary: 'Shelter rare medicinal blooms and hardy orchard grafts through harsh mountain winters.',
    epilogue:
      '{companyName}’s careful study carried them to the pinnacle of the Living Pyramid. Returning with {championUnit} to {regionName}, their wish raised a sunlit glass conservatory that keeps healing herbs and young orchard grafts thriving year-round.',
    worldMark: '{companyName}’s sunlit conservatory shelters rare herbs and grafts in {regionName}.'
  },
  {
    id: 'rival-violet-lending-library',
    source: 'corpus',
    colorFamily: 'violet',
    title: 'The Traveling Book-Carts',
    summary: 'Equip sturdy covered book-carts to carry stories, almanacs, and seed charts to rural farms.',
    epilogue:
      'Guided by their Sprite, {companyName} spent the Falling Star’s Favor on shared wonder. With {championUnit} steering the first painted wagon through {regionName}, lending book-carts brought star charts, folk songs, and farming almanacs to every doorstep.',
    worldMark: 'Lending book-carts funded by {companyName} bring almanacs and tales across {regionName}.'
  },
  {
    id: 'rival-violet-healing-spring',
    source: 'corpus',
    colorFamily: 'violet',
    title: 'The Soothing Bathhouse',
    summary: 'Channel gentle geothermal warmth into a public resting house for elders and healers.',
    epilogue:
      'Though {companyName} stood highest when the Conjunction closed, the mortal realm woke warmer for everyone. Back in {regionName}, {championUnit} opened a tranquil stone bathhouse fed by gentle warm springs where weary workers and elders find relief.',
    worldMark: 'A tranquil warm-spring resting house eases weary travelers in {regionName}.'
  }
]);

export const RIVAL_WISHES_BY_ID: Readonly<Record<string, RivalWishCorpusEntry>> = Object.freeze(
  Object.fromEntries(RIVAL_WISH_CORPUS.map((entry) => [entry.id, entry]))
);
