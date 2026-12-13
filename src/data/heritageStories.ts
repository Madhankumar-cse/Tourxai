export type StoryMode = 'concise' | 'family' | 'detailed';

export interface TimelineEvent {
  periodOrYear: string;
  title: string;
  description: string;
  verifiedSourceNote: string;
}

export interface HeritageStoryRecord {
  destinationId: string;
  destinationName: string;
  dynastyOrEra: string;
  unescoOrMonumentStatus: string;
  historicalIntro: string;
  progressiveChapters: {
    heading: string;
    body: string;
  }[];
  verificationNote: string;
  timeline: TimelineEvent[];
  offlineStoriesByMode: Record<StoryMode, string>;
}

export const HERITAGE_STORIES: Record<string, HeritageStoryRecord> = {
  madurai: {
    destinationId: 'madurai',
    destinationName: 'Madurai — Vaigai Civilization & Meenakshi Amman Temple',
    dynastyOrEra: 'Sangam Era Pandyas, Medieval Pandyas & Madurai Nayaks',
    unescoOrMonumentStatus: 'Keeladi Excavations (TN Dept. of Archaeology) & State Protected Heritage Zone',
    historicalIntro:
      'Anchored along the southern banks of the Vaigai River, Madurai is documented in classical Sangam poetry, Greek accounts by Megasthenes and Strabo, and Roman coin hoards as the seat of the Pandya kings. Its concentric lotus-shaped street plan radiates outward from the Meenakshi Sundareswarar Temple.',
    progressiveChapters: [
      {
        heading: '01. Sangam Roots & Keeladi Urban Literacy (c. 580 BCE)',
        body: 'Just 13 km southeast along the Vaigai paleo-channel, systematic excavations at Keeladi by the Tamil Nadu Department of Archaeology uncovered brick structures, ring wells, dyeing vats, and Tamil-Brahmi inscribed potsherds AMS carbon-dated to ~580 BCE.',
      },
      {
        heading: '02. Concentric Temple Urbanism & Nayak Patronage (16th–17th Century CE)',
        body: 'While the sacred shrine of Meenakshi and Sundareswarar is celebrated in 7th-century Tevaram hymns, much of the standing stone prakarams, the 14 towering gopurams, the Ayeram Kaal Mandapam (Hall of 985 carved pillars), and the Indo-Saracenic Thirumalai Nayakkar Mahal (1636 CE) were expanded under Viswanatha Nayak and Thirumalai Nayak.',
      },
      {
        heading: '03. Living Craft & Agrarian Continuity',
        body: 'The city sustains GI-tagged Madurai Sungudi tie-and-dye cotton weaving (settled by Saurashtrian weavers during the Nayak period) and GI-tagged Madurai Malli jasmine cultivation.',
      },
    ],
    verificationNote:
      'Keeladi AMS radiocarbon dates (~580 BCE) are verified by the Tamil Nadu State Department of Archaeology (2019 report). Traditional accounts of the first two mythical Sangams in submerged southern lands remain literary traditions rather than archaeologically dated events.',
    timeline: [
      {
        periodOrYear: 'c. 580 BCE',
        title: 'Keeladi Vaigai Valley Urban Settlement',
        description:
          'AMS carbon-dated Tamil-Brahmi inscribed pottery, brick drains, and carnelian trade beads along the Vaigai river corridor.',
        verifiedSourceNote: 'TN Dept. of Archaeology — Keeladi Report',
      },
      {
        periodOrYear: '1st–3rd Century CE',
        title: 'Indo-Roman Trade & Madurai Kanchi',
        description:
          'Classical Sangam anthology texts describe Madurai’s day-and-night markets (Allangadi and Nalangadi) trading pearls, pepper, and fine textiles.',
        verifiedSourceNote: 'Sangam Corpus & Roman Coin Finds',
      },
      {
        periodOrYear: '7th Century CE',
        title: 'Tevaram Hymnal Documentation',
        description:
          'Shaiva Nayanmar saints Campantar and Appar compose hymns praising the Madurai Tiruvalavay shrine.',
        verifiedSourceNote: 'Epigraphia Indica / Tevaram Canon',
      },
      {
        periodOrYear: '1623–1659 CE',
        title: 'Reign of Thirumalai Nayak',
        description:
          'Construction of the Pudu Mandapam, Vasantha Mandapam, and the grand vaulted Thirumalai Nayakkar Palace (1636 CE).',
        verifiedSourceNote: 'TN State Dept. of Archaeology',
      },
    ],
    offlineStoriesByMode: {
      concise:
        'Madurai is a 2,600-year-old urban center on the Vaigai River. Backed by ~580 BCE Tamil-Brahmi inscriptions at nearby Keeladi, the city is organized in concentric squares around the Meenakshi Amman Temple and the 1636 CE Thirumalai Nayakkar Palace.',
      family:
        'Imagine a city designed like an opening lotus flower! At the center stands the Meenakshi Amman Temple with 14 colorful towers and musical stone pillars that ring when tapped. Just 20 minutes away at the Keeladi Museum, children can see 2,600-year-old board game dice and pottery written in ancient Tamil script.',
      detailed:
        'Madurai demonstrates continuous urban evolution from Iron Age/Early Historic Vaigai settlements (Keeladi, c. 580 BCE) through Early, Medieval, and Later Pandya epigraphy to 16th–17th century Madurai Nayak architectural engineering. The temple complex integrates water management (Porthamarai Kulam), acoustic stone pillar carving in the Thousand Pillar Hall, and concentric ceremonial processional streets (Chithirai, Avani Moola, and Masi Veedhis).',
    },
  },

  thanjavur: {
    destinationId: 'thanjavur',
    destinationName: 'Thanjavur — Brihadeeswarar Temple & Chola Architecture',
    dynastyOrEra: 'Imperial Cholas (Rajaraja Chola I), Thanjavur Nayaks & Marathas',
    unescoOrMonumentStatus: 'UNESCO World Heritage Site (Ref. 250bis — Great Living Chola Temples, 1987)',
    historicalIntro:
      'Consecrated in 1010 CE by Emperor Rajaraja Chola I as Rajarajesvaram, the Brihadeeswarar Temple in Thanjavur marked a watershed in South Asian stone engineering, rising 66 meters in interlocking granite in an alluvial delta with no nearby rock quarries.',
    progressiveChapters: [
      {
        heading: '01. Imperial Conception & 1010 CE Consecration',
        body: 'In the 25th regnal year of Rajaraja Chola I (1010 CE), the copper-pot finial (stupi) was installed atop the 13-tiered Srivimana. Over 1,30,000 tons of granite were transported from quarries more than 50 km away.',
      },
      {
        heading: '02. Epigraphy as Social Ledger',
        body: 'The base molding (adhishthana) of the main vimana and enclosure walls are engraved with meticulous Tamil inscriptions recording temple treasury inventories, bronze icons, village tax endowments, 400 talippendugal (temple dancers), musicians, physicians, and accountants.',
      },
      {
        heading: '03. Nayak & Maratha Cultural Synthesis',
        body: 'Subsequent Thanjavur Nayak (16th–17th c.) and Bhonsle Maratha rulers (1674–1855 CE) added the monumental Nandi Mandapam, Subrahmanya shrine, and expanded the Saraswathi Mahal Library inside the Thanjavur Palace.',
      },
    ],
    verificationNote:
      'Construction dates (1003–1010 CE) and endowment lists are directly verified from Rajaraja Chola I’s Tamil inscriptions published in South Indian Inscriptions (Vol. II, ASI). The popular claim that the vimana "never casts a shadow at noon" is a folkloric myth—it casts a normal geometric shadow.',
    timeline: [
      {
        periodOrYear: '985–1014 CE',
        title: 'Reign of Rajaraja Chola I',
        description:
          'Consolidation of the Chola Empire across South India, Sri Lanka, and maritime trade corridors.',
        verifiedSourceNote: 'South Indian Inscriptions Vol. II (ASI)',
      },
      {
        periodOrYear: '1010 CE',
        title: 'Consecration of Rajarajesvaram (Brihadeeswarar)',
        description:
          'Rajaraja I presents gold and copper finial stupi on the 275th day of his 25th regnal year.',
        verifiedSourceNote: 'UNESCO Ref. 250 & ASI Epigraphy',
      },
      {
        periodOrYear: '1798–1832 CE',
        title: 'Serfoji II & Saraswathi Mahal Library',
        description:
          'Maratha ruler Serfoji II enriches the palace library with medical, botanical, and musical manuscripts.',
        verifiedSourceNote: 'Saraswathi Mahal Library Archives',
      },
      {
        periodOrYear: '1987 CE',
        title: 'UNESCO World Heritage Inscription',
        description:
          'Inscribed on the UNESCO World Heritage List (expanded in 2004 to include Gangaikonda Cholapuram and Darasuram).',
        verifiedSourceNote: 'UNESCO World Heritage Centre Ref. 250bis',
      },
    ],
    offlineStoriesByMode: {
      concise:
        'Completed in 1010 CE by Rajaraja Chola I, Thanjavur’s UNESCO-listed Brihadeeswarar Temple features a 66-meter hollow-core granite vimana, Chola mineral frescoes, and comprehensive Tamil inscriptions detailing 11th-century society.',
      family:
        'A thousand years ago, King Rajaraja Chola built the "Big Temple" in Thanjavur using giant granite blocks interlocking like puzzle pieces without cement! Outside its walls, he had his scribes carve the names of the temple’s musicians, flower-garland makers, and cooks right into the stone so they would never be forgotten.',
      detailed:
        'Brihadeeswarar (Rajarajesvaram, 1010 CE) exemplifies mature Dravidian Kuta-ina-kuta stone corbelling. The hollow-core 13-tier pyramidal vimana utilizes a double-wall sandhara circumambulatory passage housing 11th-century Chola frescoes painted on wet lime plaster (later overlaid in parts by 17th-century Nayak murals) and 81 sculpted Karanas of the Natya Shastra in the upper gallery.',
    },
  },

  mamallapuram: {
    destinationId: 'mamallapuram',
    destinationName: 'Mamallapuram — Pallava Rock-Cut Monuments & Port History',
    dynastyOrEra: 'Pallava Dynasty (Mahendravarman I, Narasimhavarman I Mamalla & Rajasimha)',
    unescoOrMonumentStatus: 'UNESCO World Heritage Site (Ref. 249 — Group of Monuments at Mahabalipuram, 1984)',
    historicalIntro:
      'Serving as the principal seaport of the Pallava kingdom looking toward Southeast Asia, Mamallapuram served as an open-air laboratory of 7th- and 8th-century granite architecture—evolving from excavated cave mandapams to monolithic rathas and early structural stone temples.',
    progressiveChapters: [
      {
        heading: '01. Cave Mandapams & Open-Air Bas-Reliefs (7th Century CE)',
        body: 'Under Narasimhavarman I (titled "Mamalla", 630–668 CE), master sculptors transformed living charnockite gneiss boulders into the Varaha, Mahishasuramardini, and Krishna cave temples, alongside the 29-meter-wide open-air relief of the Descent of the Ganges / Arjuna’s Penance.',
      },
      {
        heading: '02. The Monolithic Pancha Rathas',
        body: 'Carved from a single continuous whale-back granite outcrop, the five Rathas demonstrate distinct roof forms—square hut-roof (Draupadi), tiered pyramidal (Arjuna & Dharmaraja), barrel-vaulted sala (Bhima), and apsidal gajaprishtha (Nakula-Sahadeva).',
      },
      {
        heading: '03. The Structural Shore Temple (c. 700–728 CE)',
        body: 'Built by Narasimhavarman II (Rajasimha), the wave-washed Shore Temple transitioned Tamil architecture from rock excavation to dressed granite block masonry.',
      },
    ],
    verificationNote:
      'Inscribed by UNESCO in 1984 (Ref. 249). The dual scholarly interpretation of the Great Penance relief (as both Arjuna’s Penance for the Pasupata weapon and Bhagiratha’s Penance for the Descent of the Ganga) is acknowledged by ASI historians as an intentional visual pun (shlesha) in Sanskrit/Tamil poetics.',
    timeline: [
      {
        periodOrYear: '630–668 CE',
        title: 'Reign of Narasimhavarman I (Mamalla)',
        description:
          'Development of the port of Mamallapuram and excavation of major rock-cut mandapams and monolithic rathas.',
        verifiedSourceNote: 'ASI Chennai Circle & UNESCO Ref. 249',
      },
      {
        periodOrYear: '700–728 CE',
        title: 'Rajasimha & the Shore Temple',
        description:
          'Construction of the twin-vimana structural granite Shore Temple complex on the Bay of Bengal coast.',
        verifiedSourceNote: 'UNESCO World Heritage Dossier Ref. 249',
      },
      {
        periodOrYear: '1984 CE',
        title: 'First UNESCO World Heritage Site in Tamil Nadu',
        description:
          'Group of Monuments at Mahabalipuram inscribed under Criteria (i), (ii), (iii), and (vi).',
        verifiedSourceNote: 'UNESCO World Heritage Centre',
      },
    ],
    offlineStoriesByMode: {
      concise:
        'Inscribed as a UNESCO World Heritage Site in 1984, Mamallapuram preserves 7th–8th century Pallava rock-cut caves, the monolithic Pancha Rathas, the giant Descent of the Ganges relief, and the structural Shore Temple.',
      family:
        'In Mamallapuram, ancient Pallava sculptors treated whole hillsides like sketchbooks! You can stand before a cliff carved with life-sized elephants, monkeys, and a cat pretending to meditate while mice play at its feet, and see the balancing boulder called Krishna’s Butterball.',
      detailed:
        'Mamallapuram documents the complete morphological transition of early Dravidian stone architecture across three generations of Pallava monarchs: Mahendravarman I, Narasimhavarman I Mamalla (monolithic top-down rathas and narrative bas-reliefs utilizing natural rock fissures as river channels), and Narasimhavarman II Rajasimha (dressed-stone structural temples at the shoreline).',
    },
  },

  'gangaikonda-cholapuram': {
    destinationId: 'gangaikonda-cholapuram',
    destinationName: 'Gangaikonda Cholapuram — Imperial Capital of Rajendra Chola I',
    dynastyOrEra: 'Imperial Chola Dynasty (Rajendra Chola I, r. 1014–1044 CE)',
    unescoOrMonumentStatus: 'UNESCO World Heritage Site (Ref. 250bis — Great Living Chola Temples, 2004)',
    historicalIntro:
      'Founded c. 1025 CE by Rajendra Chola I after his victorious northern campaign to the Ganges and maritime expeditions across Southeast Asia, Gangaikonda Cholapuram served as the imperial Chola capital for over 250 years.',
    progressiveChapters: [
      {
        heading: '01. A New Capital & Hydraulic Victory Monument (c. 1025 CE)',
        body: 'To celebrate assuming the title "Gangaikondan" (Bringer of the Ganga), Rajendra I shifted the administrative capital north of the Kollidam river and excavated the vast Cholagangam reservoir ("Jalamayam Jayastambham" — a liquid pillar of victory).',
      },
      {
        heading: '02. Lyrical Concave Vimana Architecture',
        body: 'Rising 55 meters across nine tiers, the vimana at Gangaikonda Cholapuram deliberately departs from the stern, straight-edged geometry of Thanjavur in favor of a gentle concave upward curve and richly plastic high-relief sculpture.',
      },
      {
        heading: '03. Maligaimedu Royal Palace Excavations',
        body: 'Just 2 km west at Maligaimedu, ongoing excavations by the Tamil Nadu Department of Archaeology have revealed the fired-brick foundations, roof tiles, Chinese celadon ware, and ivory artifacts of the royal Chola palace.',
      },
    ],
    verificationNote:
      'Verified via the Tiruvalangadu Copper Plates of Rajendra Chola I, UNESCO World Heritage Ref. 250bis (2004 extension), and Tamil Nadu Department of Archaeology excavation reports at Maligaimedu.',
    timeline: [
      {
        periodOrYear: '1014–1044 CE',
        title: 'Reign of Rajendra Chola I',
        description:
          'Expansion of Chola naval and overland influence; diplomatic and trade missions reach Song Dynasty China and Srivijaya.',
        verifiedSourceNote: 'Tiruvalangadu Copper Plates (ASI)',
      },
      {
        periodOrYear: 'c. 1025–1035 CE',
        title: 'Foundation of Gangaikonda Cholapuram & Cholagangam Tank',
        description:
          'Construction of the royal capital, Brihadeeswarar temple, and the 16-mile irrigation reservoir.',
        verifiedSourceNote: 'UNESCO Ref. 250bis',
      },
      {
        periodOrYear: '2004 CE',
        title: 'UNESCO World Heritage Extension',
        description:
          'Joined Thanjavur and Darasuram under the Great Living Chola Temples UNESCO inscription.',
        verifiedSourceNote: 'UNESCO World Heritage Centre',
      },
    ],
    offlineStoriesByMode: {
      concise:
        'Built around 1025 CE by Rajendra Chola I as the new imperial Chola capital, UNESCO-listed Gangaikonda Cholapuram is celebrated for its graceful concave 55-meter vimana and the historic Cholagangam water reservoir.',
      family:
        'When King Rajendra Chola wanted to build a temple to match his father’s great temple in Thanjavur, he gave its tower soft, curved edges that look like a lotus bud reaching for the sky. Instead of building a stone victory tower, he dug a giant lake called Cholagangam so farmers would have water for centuries!',
      detailed:
        'Gangaikonda Cholapuram’s Srivimana features an octagonal griva and sikhara resting on a nine-storeyed concave pyramidal superstructure. Its niche sculptures—particularly the Chandesanugraha-murti (Shiva crowning the devotee Chandesa with a floral garland), Nataraja, and Sarasvati—represent the zenith of 11th-century Chola stone modeling.',
    },
  },

  'chettinad-karaikudi': {
    destinationId: 'chettinad-karaikudi',
    destinationName: 'Chettinad — Nagarathar Mansions, Water Urbanism & Crafts',
    dynastyOrEra: '19th to Early 20th Century CE (Nagarathar Mercantile Community)',
    unescoOrMonumentStatus: 'UNESCO World Heritage Tentative List (Ref. 5920, 2014) & Multiple GI-Tagged Crafts',
    historicalIntro:
      'Spread across a dry semi-arid plain in Sivaganga and Pudukkottai districts, the 73 surviving villages of Chettinad represent a masterclass in grid-planned vernacular urbanism, rainwater harvesting (ooranis), and global material exchange.',
    progressiveChapters: [
      {
        heading: '01. Grid-Planned Villages & Oorani Hydrological Systems',
        body: 'Every Chettinad village—such as Kanadukathan, Pallathur, and Athangudi—was laid out on a north-south/east-west rectilinear grid linked to cascading surface water tanks (ooranis) that recharged groundwater in a low-rainfall zone.',
      },
      {
        heading: '02. The Architecture of the Chettinad Valavu Mansion',
        body: 'Constructed between 1850 and 1940, each mansion spans an entire street block with sequential open courtyards (valavu for ceremonies, rendam kattu for storage, moondram kattu for kitchens), finished in egg-white and shell-lime plaster (chepauk) and carved Burma teak.',
      },
      {
        heading: '03. GI-Tagged Athangudi Tiles, Kottan Baskets & Kandangi Sarees',
        body: 'Local artisans hand-pour geometric cement-and-oxide floor tiles on glass plates in Athangudi, weave vibrant palmyra-leaf Kottan baskets, and loom earthy two-bordered Kandangi cotton sarees.',
      },
    ],
    verificationNote:
      'Verified by the UNESCO World Heritage Tentative List dossier "Chettinad, Village Clusters of the Tamil Merchants" (Ref. 5920, submitted 2014) and Government of India Geographical Indication Registry records for Chettinad Kottan, Kandangi Saree, and Athangudi Tiles.',
    timeline: [
      {
        periodOrYear: '18th–19th Century CE',
        title: 'Development of the 96 Nagarathar Village Network',
        description:
          'Settlement around the nine clan temples (Nagarathar Kovils) with integrated oorani water tanks.',
        verifiedSourceNote: 'UNESCO Tentative List Ref. 5920',
      },
      {
        periodOrYear: '1870–1935 CE',
        title: 'Peak Mansion Construction Era',
        description:
          'Synthesis of Tamil courtyard planning with Burmese teak, Italian marble, and Japanese ceramic tiles.',
        verifiedSourceNote: 'UNESCO / Tamil Nadu Tourism',
      },
      {
        periodOrYear: '2013–2024 CE',
        title: 'Geographical Indication (GI) Recognition',
        description:
          'Chettinad Kottan baskets, Kandangi sarees, and Athangudi handmade tiles receive official GI certification.',
        verifiedSourceNote: 'GI Registry of India',
      },
    ],
    offlineStoriesByMode: {
      concise:
        'Chettinad comprises 73 heritage villages built by the Nagarathar merchant community in Sivaganga and Pudukkottai districts, renowned for rainwater-harvesting courtyard mansions, GI-tagged Athangudi tiles, Kandangi weaves, and heirloom pepper-spice cuisine.',
      family:
        'In Chettinad, houses are as big as palaces with 80 rooms and open-sky courtyards that catch every drop of rain into underground tanks! You can watch artisans in Athangudi village pour colorful liquid sand and oxides onto glass sheets to make patterned floor tiles by hand.',
      detailed:
        'Listed on the UNESCO World Heritage Tentative List (Ref. 5920), Chettinad’s residential architecture employs passive thermal regulation: thick brick walls coated in breathable karai lime-and-egg-albumen plaster, double-layered terracotta roof tiles, and central stack-effect courtyards (valavu) that draw cool air through carved teak colonnades.',
    },
  },

  rameswaram: {
    destinationId: 'rameswaram',
    destinationName: 'Rameswaram — Pillared Corridors, Pamban Bridge & Marine Biosphere',
    dynastyOrEra: 'Medieval Pandyas, Jaffna Kings & Setupati Rulers of Ramnad (12th–18th Century CE)',
    unescoOrMonumentStatus: 'Borders UNESCO Gulf of Mannar Biosphere Reserve (2001)',
    historicalIntro:
      'Set on Pamban Island between the Palk Strait and the Gulf of Mannar, Rameswaram unites monumental Setupati-era temple architecture with early 20th-century maritime rail engineering and one of South Asia’s richest coral-and-seagrass marine biospheres.',
    progressiveChapters: [
      {
        heading: '01. The Chokkattan Mandapam & 1,219-Meter Sandstone Corridors',
        body: 'While the inner sanctum of Ramanathaswamy Temple was reconstructed in masonry during the 12th century CE, the world-famous third prakaram (Chokkattan Mandapam)—stretching 1,219 meters with 1,212 five-foot-high carved sandstone pillars—was built in the 18th century under Muthuramalinga Setupati and his minister Pradani Muthirulappa Pillai.',
      },
      {
        heading: '02. The 1914 Pamban Cantilever Sea Bridge & Dhanushkodi',
        body: 'Inaugurated on February 24, 1914, the 2.06 km Pamban Railway Bridge with its Scherzer rolling lift span connected Rameswaram Island to mainland Mandapam, serving the historic Boat Mail route to Dhanushkodi until the December 1964 cyclone.',
      },
      {
        heading: '03. Gulf of Mannar Marine Biosphere Reserve',
        body: 'South of the island lies the Gulf of Mannar Biosphere Reserve (21 islands), sheltering dugongs (sea cows), green sea turtles, and Indo-Pacific coral reefs.',
      },
    ],
    verificationNote:
      '18th-century Setupati patronage of the third corridor is documented in Ramnad Copper Plates and Ramanathapuram District Gazetteers. Pamban Bridge opening date (Feb 24, 1914) and December 22–23, 1964 Dhanushkodi cyclone are verified in Southern Railway historical archives.',
    timeline: [
      {
        periodOrYear: '12th Century CE',
        title: 'Early Masonry Sanctum Construction',
        description:
          'Transition of the inner shrines at Rameswaram into stone masonry under Pandya and Sri Lankan royal patronage.',
        verifiedSourceNote: 'Ramanathapuram District Gazetteer',
      },
      {
        periodOrYear: '1740–1770 CE',
        title: 'Completion of the Third Corridor (Chokkattan Mandapam)',
        description:
          'Setupati rulers of Ramnad construct the 1,212-pillar outer sandstone corridor and 22 sacred temple wells (theerthams).',
        verifiedSourceNote: 'Ramnad Epigraphic Records',
      },
      {
        periodOrYear: '1914 CE',
        title: 'Opening of the Pamban Sea Railway Bridge',
        description:
          'India’s first sea bridge opens with a double-leaf Scherzer rolling lift span across the Palk Strait.',
        verifiedSourceNote: 'Southern Railway Archives',
      },
      {
        periodOrYear: '2001 CE',
        title: 'UNESCO Man and the Biosphere Recognition',
        description:
          'Gulf of Mannar Biosphere Reserve added to the UNESCO World Network of Biosphere Reserves.',
        verifiedSourceNote: 'UNESCO MAB Programme',
      },
    ],
    offlineStoriesByMode: {
      concise:
        'Rameswaram on Pamban Island is home to the world’s longest pillared temple corridor (1,219m built under the Setupati rulers of Ramnad), the historic 1914 Pamban sea bridge corridor, the sandbar confluence of Dhanushkodi, and the UNESCO Gulf of Mannar Biosphere Reserve.',
      family:
        'Cross the turquoise sea over the Pamban Bridge to reach Rameswaram Island! Inside the Ramanathaswamy Temple, you can look down a hallway of 1,212 carved pillars that stretches over a kilometer long, and visit the hometown memorial of rocket scientist and President Dr. A.P.J. Abdul Kalam.',
      detailed:
        'Rameswaram’s third prakaram measures 210 meters east-west by 199 meters north-south on the exterior, raised on a 1.5-meter plinth with 1,212 composite pillars carved with yalis, lotus medallions, and Setupati donor portraits. All sandstone blocks were ferried across the sea from mainland quarries.',
    },
  },

  kanyakumari: {
    destinationId: 'kanyakumari',
    destinationName: 'Kanyakumari — Confluence of Three Seas & Thiruvalluvar Monument',
    dynastyOrEra: 'Sangam Era Ay/Pandya Mentions, Venad/Travancore & Modern Tamil Cultural Renaissance',
    unescoOrMonumentStatus: 'ASI Protected Vattakottai Fort & State Cultural Landmark',
    historicalIntro:
      'At latitude 8°04\'N—the southernmost tip of mainland India—Kanyakumari marks the geographic meeting point of the Bay of Bengal, the Arabian Sea, and the Indian Ocean, and the southern terminus of the Western Ghats.',
    progressiveChapters: [
      {
        heading: '01. Classical Maritime Geography (Komaria Akron)',
        body: 'Known in early Tamil Sangam poems as Kumari and recorded in the 1st-century CE Greek maritime handbook Periplus of the Erythraean Sea and Ptolemy’s Geography as "Komaria Akron", the cape served as a key navigational landmark for Indian Ocean mariners.',
      },
      {
        heading: '02. 18th-Century Coastal Defense at Vattakottai Fort',
        body: 'Six kilometers northeast along the coast stands Vattakottai ("Circular Fort"), reconstructed in granite blocks during the 18th century under Captain Eustachius De Lannoy for Marthanda Varma of Travancore, featuring coastal watchtowers and a freshwater pond inside the ramparts.',
      },
      {
        heading: '03. The 133-Foot Thiruvalluvar Statue & Vivekananda Rock (1970 & 2000 CE)',
        body: 'Atop the twin offshore charnockite rocks stand the 1970 Vivekananda Rock Memorial and the 133-foot stone monument to classical Tamil poet-philosopher Thiruvalluvar (sculpted by Dr. V. Ganapati Sthapati and inaugurated on January 1, 2000), where every dimension encodes the structure of the Tirukkural.',
      },
    ],
    verificationNote:
      'References to "Komaria" in the 1st-century CE Periplus Maris Erythraei (Sec. 58–59), Vattakottai Fort ASI protection records, and the architectural specifications of the Thiruvalluvar Statue (38-foot pedestal for Aram + 95-foot statue for Porul and Inbam = 133 feet for 133 chapters) are fully verified.',
    timeline: [
      {
        periodOrYear: '1st Century CE',
        title: 'Mention in the Periplus of the Erythraean Sea',
        description:
          'Greco-Roman maritime chronicle documents Cape Komaria as a sacred bathing and navigation point.',
        verifiedSourceNote: 'Periplus Maris Erythraei Sec. 58',
      },
      {
        periodOrYear: '9th Century CE',
        title: 'Chitharal (Tirucharanathupalli) Rock-Cut Reliefs',
        description:
          'Carving of Jain Tirthankara and Padmavati reliefs under Early Pandya/Ay king Varaguna I in Kanyakumari district.',
        verifiedSourceNote: 'ASI Thrissur/Chennai Circle',
      },
      {
        periodOrYear: 'c. 1744–1760 CE',
        title: 'Granite Reconstruction of Vattakottai Coastal Fort',
        description:
          'Seaside artillery fort built with sloped granite walls and watchtowers overlooking the Bay of Bengal.',
        verifiedSourceNote: 'ASI Monument Record',
      },
      {
        periodOrYear: 'January 1, 2000 CE',
        title: 'Inauguration of the 133-Foot Thiruvalluvar Statue',
        description:
          '3,681 dressed granite stones weighing 7,000 tons assembled atop the offshore rock.',
        verifiedSourceNote: 'Tamil Nadu Tourism Development Corp',
      },
    ],
    offlineStoriesByMode: {
      concise:
        'Kanyakumari sits at the southernmost point of mainland India where three water bodies meet. Documented since the 1st-century CE Periplus, it features the 133-foot Thiruvalluvar Statue, Vivekananda Rock Memorial, and the 18th-century granite Vattakottai Fort.',
      family:
        'At Kanyakumari, you can watch both the sun rise over the Bay of Bengal and set into the Arabian Sea from the same shoreline! Out on a rocky island stands a 133-foot stone statue of the poet Thiruvalluvar—made exactly 133 feet tall to match the 133 chapters of his book of wisdom, the Tirukkural.',
      detailed:
        'Sculpted under master sthapathi Dr. V. Ganapati Sthapati using 3,681 blocks of Ambasamudram and Sholinganallur granite, the Thiruvalluvar Statue translates literary structure into architectural proportion: a 38-foot-high adhishthana pedestal representing the 38 chapters of Aram (Virtue), surmounted by a 95-foot statue representing the 70 chapters of Porul (Polity/Wealth) and 25 chapters of Inbam (Love).',
    },
  },
};

export const FEATURED_STORY_IDS = [
  'madurai',
  'thanjavur',
  'mamallapuram',
  'gangaikonda-cholapuram',
  'chettinad-karaikudi',
  'rameswaram',
  'kanyakumari',
];
