import {
  Destination,
  DestinationCategory,
  RegionZone,
  StartingCity,
} from '../types/tourism';

export const STARTING_CITY_COORDINATES: Record<
  StartingCity,
  { lat: number; lng: number; state: string; railJunction: string }
> = {
  Chennai: {
    lat: 13.0827,
    lng: 80.2707,
    state: 'Tamil Nadu',
    railJunction: 'Chennai Egmore (MS) / MGR Central (MAS)',
  },
  Coimbatore: {
    lat: 11.0168,
    lng: 76.9558,
    state: 'Tamil Nadu',
    railJunction: 'Coimbatore Junction (CBE)',
  },
  Madurai: {
    lat: 9.9252,
    lng: 78.1198,
    state: 'Tamil Nadu',
    railJunction: 'Madurai Junction (MDU)',
  },
  Tiruchirappalli: {
    lat: 10.7905,
    lng: 78.7047,
    state: 'Tamil Nadu',
    railJunction: 'Tiruchirappalli Junction (TPJ)',
  },
  Bengaluru: {
    lat: 12.9716,
    lng: 77.5946,
    state: 'Karnataka (Gateway)',
    railJunction: 'KSR Bengaluru / SMVT',
  },
  Kochi: {
    lat: 9.9312,
    lng: 76.2673,
    state: 'Kerala (Gateway)',
    railJunction: 'Ernakulam Junction (ERS)',
  },
};


export const TAMIL_NADU_DESTINATIONS: Destination[] = [
  // ============================================================================
  // NORTHERN COROMANDEL
  // ============================================================================
  {
    id: 'mamallapuram',
    name: 'Mamallapuram (Mahabalipuram)',
    tamilName: 'மாமல்லபுரம்',
    district: 'Chengalpattu',
    region: RegionZone.NORTH_COROMANDEL,
    category: DestinationCategory.HERITAGE,
    isHiddenGem: false,
    typicalDemandLevel: 'High',
    demandContextNote:
      'High weekend & December–January heritage footfall due to 58 km proximity to Chennai along East Coast Road.',
    balancedAlternativeIds: ['kanchipuram', 'pulicat-pazhaverkadu', 'gingee-fort'],
    balancingRationale:
      'Travelers seeking 7th–8th century Pallava sandstone structural temples and sculptural panels can pair or substitute weekend peak hours with Kanchipuram (Kailasanathar Temple) or Gingee Fort.',
    shortTagline: '7th-century Pallava rock-cut rathas and coastal bas-reliefs.',
    description:
      'A UNESCO World Heritage Group of Monuments carved under the Pallava kings Narasimhavarman I and Rajasimha. Known for the wave-washed Shore Temple, the open-air relief of the Descent of the Ganges, and the monolithic Pancha Rathas carved from single granite outcrops.',
    architecturalOrEcologicalFact:
      'Inscribed as a UNESCO World Heritage Site in 1984 (Ref. 249); features over 40 monolithic and cave sanctuaries dating to the 7th and 8th centuries CE.',
    estimatedVisitHours: 6,
    recommendedDays: 1,
    bestSeason: 'November to February',
    coordinates: { lat: 12.6208, lng: 80.1945 },
    estimatedDailyCostINR: {
      homestay_eco: 2200,
      comfort_hotel: 4600,
      heritage_boutique: 9500,
    },
    entryFeeEstimateINR: 40,
    localCraftOrFood: 'GI-tagged Mamallapuram stone sculpture guilds & grilled Coromandel seer fish.',
    nearestRailhead: 'Chengalpattu Junction (29 km) / Chennai Egmore (56 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 8,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Take MTC/TNSTC route buses along ECR and explore the heritage core on foot or rented bicycle to keep vehicle emissions away from the sandstone monuments.',
    },
    verifiedSources: [
      {
        title: 'UNESCO World Heritage List — Group of Monuments at Mahabalipuram (Ref 249)',
        url: 'https://whc.unesco.org/en/list/249',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Tamil Nadu Tourism — Mamallapuram Official Guide',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/mahabalipuram',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/mamallapuram.jpg',
    imageAlt: 'Shore Temple at Mamallapuram overlooking the Bay of Bengal coast',
    photoAttribution: {
      author: "Vyacheslav Argenberg",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Mamallapuram,_Shore_Temple,_India.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'kanchipuram',
    name: 'Kanchipuram Historic Temple & Weavers Quarter',
    tamilName: 'காஞ்சிபுரம்',
    district: 'Kanchipuram',
    region: RegionZone.NORTH_COROMANDEL,
    category: DestinationCategory.RURAL_CRAFT,
    isHiddenGem: false,
    typicalDemandLevel: 'Moderate',
    demandContextNote:
      'Steady pilgrim and textile buyer flow, but early morning heritage trails around Kailasanathar Temple remain serene.',
    balancedAlternativeIds: ['mamallapuram', 'gingee-fort'],
    balancingRationale:
      'Offers the oldest surviving Pallava sandstone structure (Kailasanathar, c. 700 CE) with lower coastal weekend congestion than Mamallapuram, plus direct weaver cooperative access.',
    shortTagline: 'Pallava sandstone sanctuaries and GI-certified handloom silk cooperatives.',
    description:
      'Once the capital of the Pallava dynasty and celebrated in Sangam literature as Kanchi, the city blends monumental Dravidian architecture (Kailasanathar, Ekambareswarar, and Vaikunta Perumal temples) with living pit-loom silk weaving quarters.',
    architecturalOrEcologicalFact:
      'Kanchipuram Silk received Geographical Indication (GI) status in 2005–06; traditional korvai weaving joins the body and contrast border using three shuttles.',
    estimatedVisitHours: 7,
    recommendedDays: 1,
    bestSeason: 'October to March',
    coordinates: { lat: 12.8342, lng: 79.7036 },
    estimatedDailyCostINR: {
      homestay_eco: 1850,
      comfort_hotel: 3500,
      heritage_boutique: 6800,
    },
    entryFeeEstimateINR: 0,
    localCraftOrFood: 'Kovil idli steamed in bamboo baskets spiced with dried ginger and black pepper, and handwoven Kanchipuram silk.',
    nearestRailhead: 'Kanchipuram Station (CJ) — direct suburban/express link to Chennai & Chengalpattu',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 9,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Purchase textiles directly from Co-optex or registered weavers’ cooperative societies on Gandhi Road and Pillaiyarpalayam to ensure fair wages reach master weavers.',
    },
    verifiedSources: [
      {
        title: 'Tamil Nadu Tourism — Kanchipuram',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/kanchipuram',
        type: 'Official Tourism Portal',
      },
      {
        title: 'Archaeological Survey of India — Chennai Circle Monuments',
        url: 'https://asimadrascircle.in/',
        type: 'UNESCO / ASI Record',
      },
    ],
    imageUrl: '/assets/destinations/kanchipuram.jpg',
    imageAlt: 'Kailasanathar Temple sandstone sanctuary in Kanchipuram',
    photoAttribution: {
      author: "Pinakpani",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Kanchi_Kailasanathar_Temple_at_Kanchipuram,_Tamil_Nadu_01.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'gingee-fort',
    name: 'Gingee Fort Complex (Senji)',
    tamilName: 'செஞ்சிக் கோட்டை',
    district: 'Viluppuram',
    region: RegionZone.NORTH_COROMANDEL,
    category: DestinationCategory.HERITAGE,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Low visitor density year-round despite monumental scale across three fortified granite hills.',
    balancedAlternativeIds: ['mamallapuram', 'kanchipuram'],
    balancingRationale:
      'Ideal low-crowd heritage alternative in Northern Tamil Nadu, dispersing footfall inland from the busy Chennai–Mamallapuram–Puducherry coastal corridor.',
    shortTagline: 'Three fortified granite citadels enclosing granaries, kalyana mahals, and stepwells.',
    description:
      'Spanning Rajagiri, Krishnagiri, and Chandrayandurg hills enclosed by a 13 km defensive wall, Gingee Fort was fortified by the Nayaks, Bijapur Sultans, Marathas under Shivaji, Mughals, French, and British. Its multi-storeyed Kalyana Mahal, vaulted horse stables, and hilltop granaries survive remarkably intact.',
    architecturalOrEcologicalFact:
      'Protected Monument of National Importance under the Archaeological Survey of India; features gravity-fed ceramic pipe water systems from hilltop reservoirs.',
    estimatedVisitHours: 5,
    recommendedDays: 1,
    bestSeason: 'November to February',
    coordinates: { lat: 12.2512, lng: 79.3964 },
    estimatedDailyCostINR: {
      homestay_eco: 1500,
      comfort_hotel: 2900,
      heritage_boutique: 5400,
    },
    entryFeeEstimateINR: 25,
    localCraftOrFood: 'Wood-pressed groundnut oil dishes and millet kali in Viluppuram villages.',
    nearestRailhead: 'Tindivanam (28 km) / Tiruvannamalai (38 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 8,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Carry a refillable steel flask for the Rajagiri hill climb; single-use plastics are restricted inside the ASI monument perimeter.',
    },
    verifiedSources: [
      {
        title: 'Viluppuram District Official Portal — Gingee Fort',
        url: 'https://viluppuram.nic.in/tourist-place/gingee-fort/',
        type: 'District Gazetteer',
      },
      {
        title: 'Tamil Nadu Tourism — Gingee Fort',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/gingee-fort',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/gingee-fort.jpg',
    imageAlt: 'Panoramic view of the fortified granite citadels at Gingee Fort (Senji)',
    photoAttribution: {
      author: "Arun Ganesh (PlaneMad / Wikimedia Commons)",
      license: "CC BY-SA 2.5",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/2.5",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Gingee_Fort_panorama.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'pulicat-pazhaverkadu',
    name: 'Pazhaverkadu (Pulicat Lagoon & Dutch Heritage)',
    tamilName: 'பழவேற்காடு',
    district: 'Tiruvallur',
    region: RegionZone.NORTH_COROMANDEL,
    category: DestinationCategory.COASTAL_BACKWATER,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Quiet coastal lagoon ecosystem north of Chennai; requires mindful small-group eco-etiquette during winter bird migration.',
    balancedAlternativeIds: ['mamallapuram', 'pichavaram-mangroves'],
    balancingRationale:
      'Redirects weekend coastal day-trippers from overcrowded south Chennai beaches to a tranquil brackish-water lagoon and 17th-century maritime history trail.',
    shortTagline: 'India’s second-largest brackish lagoon with 17th-century Dutch cemetery and birdlife.',
    description:
      'Where the Arani and Kalangi rivers meet the Bay of Bengal, Pazhaverkadu combines winter migratory waterbird habitats (flamingos, pelicans, painted storks) with remnants of Fort Geldria (1613) and intricately carved Dutch tombstones.',
    architecturalOrEcologicalFact:
      'Spans ~759 sq km across the Tamil Nadu–Andhra Pradesh border; palm-leaf (olaikottai) weaving is practiced by women’s collectives in surrounding fishing hamlets.',
    estimatedVisitHours: 5,
    recommendedDays: 1,
    bestSeason: 'November to February (Migratory Bird Season)',
    coordinates: { lat: 13.4167, lng: 80.3167 },
    estimatedDailyCostINR: {
      homestay_eco: 1600,
      comfort_hotel: 3100,
      heritage_boutique: 5800,
    },
    entryFeeEstimateINR: 0,
    localCraftOrFood: 'Pazhaverkadu palm-leaf basketry cooperatives & traditional lagoon mud-crab curry.',
    nearestRailhead: 'Ponneri Station (19 km) on Chennai Central–Gummidipoondi Suburban Line',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 9,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Hire licensed local artisanal fishermen for non-motorized or low-wake lagoon rides and maintain a respectful 100m buffer from wading bird flocks.',
    },
    verifiedSources: [
      {
        title: 'Tiruvallur District Official Portal — Pulicat Lake',
        url: 'https://tiruvallur.nic.in/tourist-place/pulicat-lake/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/pulicat-pazhaverkadu.jpg',
    imageAlt: 'Brackish coastal waters and bird habitat at Pulicat Lagoon (Pazhaverkadu)',
    photoAttribution: {
      author: "Pranayraj1985",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Pulicat_Lake_16.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'jawadhu-hills',
    name: 'Jawadhu Hills & Vainu Bappu Observatory Trail',
    tamilName: 'ஜவ்வாது மலை',
    district: 'Tirupattur & Tiruvannamalai',
    region: RegionZone.NORTH_COROMANDEL,
    category: DestinationCategory.HILL_FOREST,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Very low commercial footfall; peaceful Eastern Ghats plateau at ~1,100m elevation.',
    balancedAlternativeIds: ['ooty-udhagamandalam', 'kodaikanal'],
    balancingRationale:
      'Provides a serene Eastern Ghats forest retreat, tribal millet farming culture, and astronomical heritage (Kavalur) without the peak-season traffic bottlenecks of Ooty or Kodaikanal.',
    shortTagline: 'Eastern Ghats sandalwood valleys, Kavalur astronomy heritage, and Little Millet farms.',
    description:
      'An undulating Eastern Ghats range inhabited by Malayali tribal communities known for organic samai (little millet) cultivation, honey harvesting, the seasonal Beemanmadavu Waterfall, and the Vainu Bappu Astronomical Observatory at Kavalur.',
    architecturalOrEcologicalFact:
      'Home to the Vainu Bappu Observatory operated by the Indian Institute of Astrophysics, chosen for its low light pollution and stable atmospheric seeing.',
    estimatedVisitHours: 8,
    recommendedDays: 2,
    bestSeason: 'September to March',
    coordinates: { lat: 12.5786, lng: 78.8261 },
    estimatedDailyCostINR: {
      homestay_eco: 1650,
      comfort_hotel: 3100,
      heritage_boutique: 5500,
    },
    entryFeeEstimateINR: 0,
    localCraftOrFood: 'Wild forest honey, roasted samai (little millet) pongal, and jackfruit preserves.',
    nearestRailhead: 'Jolarpettai Junction (JTJ — 35 km) / Vaniyambadi (29 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'Moderate',
      communityBenefitScore: 9,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Avoid bright outdoor camp lighting at night to preserve the Kavalur dark-sky corridor.',
    },
    verifiedSources: [
      {
        title: 'Indian Institute of Astrophysics — Vainu Bappu Observatory Kavalur',
        url: 'https://www.iiap.res.in/centers/vbo/',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Tiruvannamalai District Portal — Jawadhu Hills',
        url: 'https://tiruvannamalai.nic.in/tourist-place/jawadhu-hills/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/jawadhu-hills.jpg',
    imageAlt: '93-inch and 40-inch telescopes at Vainu Bappu Observatory in Jawadhu Hills',
    photoAttribution: {
      author: "Prateek Karandikar",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:93-inch_telescope_seen_from_the_40-inch_telescope_at_Vainu_Bappu_Observatory.JPG",
      isAuthenticPhotograph: true,
    },
  },

  // ============================================================================
  // CAUVERY DELTA & CHOLA HEARTLAND
  // ============================================================================
  {
    id: 'thanjavur',
    name: 'Thanjavur (Brihadeeswarar & Maratha Palace)',
    tamilName: 'தஞ்சாவூர்',
    district: 'Thanjavur',
    region: RegionZone.CAUVERY_DELTA,
    category: DestinationCategory.HERITAGE,
    isHiddenGem: false,
    typicalDemandLevel: 'High',
    demandContextNote:
      'Primary cultural hub of the Cauvery Delta; mornings (6:30–9:00 AM) and late afternoons offer the best granite light.',
    balancedAlternativeIds: ['gangaikonda-cholapuram', 'darasuram-kumbakonam', 'tharangambadi-tranquebar'],
    balancingRationale:
      'Visitors admiring Rajaraja Chola I’s Brihadeeswarar Temple can extend or balance their itinerary with Rajendra Chola’s Gangaikonda Cholapuram (70 km) and Airavatesvara Temple at Darasuram (36 km)—all part of the same UNESCO Great Living Chola Temples inscription.',
    shortTagline: 'UNESCO Great Living Chola Temple, Saraswathi Mahal Library, and bronze casting.',
    description:
      'The imperial capital of the Cholas and later the Nayaks and Marathas. Consecrated in 1010 CE by Rajaraja Chola I, the Brihadeeswarar (Peruvudaiyar) Temple features a 66-meter hollow-core granite vimana, Chola frescoes, and epigraphic inscriptions detailing temple dancers, musicians, and endowments.',
    architecturalOrEcologicalFact:
      'Inscribed under UNESCO World Heritage Ref. 250bis (Great Living Chola Temples); the Saraswathi Mahal Library holds over 49,000 palm-leaf and paper manuscripts in Tamil, Sanskrit, Marathi, and Telugu.',
    estimatedVisitHours: 8,
    recommendedDays: 2,
    bestSeason: 'November to March',
    coordinates: { lat: 10.7828, lng: 79.1318 },
    estimatedDailyCostINR: {
      homestay_eco: 2000,
      comfort_hotel: 3900,
      heritage_boutique: 8200,
    },
    entryFeeEstimateINR: 50,
    localCraftOrFood: 'GI-tagged Thanjavur Veena, Art Plate (Thalaiyatti Bommai & embossed brass/silver), and Thanjavur Degree Filter Coffee.',
    nearestRailhead: 'Thanjavur Junction (TJ)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 9,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Visit registered bronze sthapathi workshops in Swamimalai and veena luthiers in South Main Street directly rather than buying mass-produced souvenirs.',
    },
    verifiedSources: [
      {
        title: 'UNESCO World Heritage — Great Living Chola Temples (Ref 250)',
        url: 'https://whc.unesco.org/en/list/250',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Thanjavur District Official Portal',
        url: 'https://thanjavur.nic.in/tourism/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/thanjavur.jpg',
    imageAlt: 'Brihadeeswarar Temple vimana and Nandi Mandapam illuminated at dusk in Thanjavur',
    photoAttribution: {
      author: "Original:  Rainer Halama\nDerivative work:  UnpetitproleX",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Brihadisvara_Temple_during_Maha_Shivaratri-WUS03611_(edit).jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'gangaikonda-cholapuram',
    name: 'Gangaikonda Cholapuram',
    tamilName: 'கங்கைகொண்ட சோழபுரம்',
    district: 'Ariyalur',
    region: RegionZone.CAUVERY_DELTA,
    category: DestinationCategory.HERITAGE,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Receives a fraction of Thanjavur’s daily visitor volume despite holding identical UNESCO World Heritage status.',
    balancedAlternativeIds: ['thanjavur', 'darasuram-kumbakonam'],
    balancingRationale:
      'Direct UNESCO sibling to Thanjavur Brihadeeswarar (built 25 years later by Rajendra Chola I), offering an unhurried, deeply contemplative architectural study.',
    shortTagline: 'Rajendra Chola I’s 11th-century imperial capital with fluid concave vimana contours.',
    description:
      'Founded c. 1025 CE by Rajendra Chola I to commemorate his expedition to the Gangetic plains and maritime Southeast Asia. Its Brihadeeswarar Temple features a graceful nine-tier concave-curved vimana and masterwork Chola sculptures including the Chandesanugraha-murti and Sarasvati.',
    architecturalOrEcologicalFact:
      'Includes the historic Cholagangam tank (Ponneri lake), a 11th-century man-made irrigation reservoir that sustained the royal capital.',
    estimatedVisitHours: 4,
    recommendedDays: 1,
    bestSeason: 'November to March',
    coordinates: { lat: 11.2063, lng: 79.4488 },
    estimatedDailyCostINR: {
      homestay_eco: 1550,
      comfort_hotel: 2900,
      heritage_boutique: 6200,
    },
    entryFeeEstimateINR: 0,
    localCraftOrFood: 'Jayankondam handloom cotton weaves and traditional Cauvery delta banana leaf meals.',
    nearestRailhead: 'Kumbakonam (34 km) / Ariyalur (48 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 9,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Combine with the nearby Maligaimedu archaeological site museum via frequent TNSTC buses running between Kumbakonam and Jayankondam.',
    },
    verifiedSources: [
      {
        title: 'UNESCO World Heritage — Great Living Chola Temples',
        url: 'https://whc.unesco.org/en/list/250',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Ariyalur District Portal — Gangaikonda Cholapuram',
        url: 'https://ariyalur.nic.in/tourist-place/gangaikonda-cholapuram/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/gangaikonda-cholapuram.jpg',
    imageAlt: 'Brihadeeswarar Temple entrance and carved vimana at Gangaikonda Cholapuram',
    photoAttribution: {
      author: "Phadke09",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Gangaikonda_Cholapuram_Temple_entrance.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'darasuram-kumbakonam',
    name: 'Darasuram & Swamimalai Artisan Corridor',
    tamilName: 'தாராசுரம் மற்றும் சுவாமிமலை',
    district: 'Thanjavur',
    region: RegionZone.CAUVERY_DELTA,
    category: DestinationCategory.RURAL_CRAFT,
    isHiddenGem: true,
    typicalDemandLevel: 'Moderate',
    demandContextNote:
      'Calm on weekdays; offers intimate access to 12th-century miniature stone carvings and lost-wax bronze foundries.',
    balancedAlternativeIds: ['thanjavur', 'kanchipuram'],
    balancingRationale:
      'Pairs the third UNESCO Great Living Chola Temple (Airavatesvara) with living Chola bronze-casting (cire perdue) workshops in Swamimalai, just 6 km away.',
    shortTagline: 'Chariot-shaped 12th-century Airavatesvara Temple and GI-tagged lost-wax bronze foundries.',
    description:
      'Built by Rajaraja Chola II in the 12th century, the Airavatesvara Temple at Darasuram is designed as a stone chariot drawn by horses and elephants, famous for its musical stone steps (balustrade) and 108 Shaiva Nayanmar narrative reliefs. Nearby Swamimalai preserves the 1,000-year-old Madhuchista Vidhana (lost-wax) bronze casting tradition.',
    architecturalOrEcologicalFact:
      'Swamimalai Bronze Icons hold a Geographical Indication (GI) tag; each solid icon (gana murti) is cast from a unique beeswax model destroyed during pouring, ensuring no two sculptures are identical.',
    estimatedVisitHours: 6,
    recommendedDays: 1,
    bestSeason: 'October to March',
    coordinates: { lat: 10.9484, lng: 79.3566 },
    estimatedDailyCostINR: {
      homestay_eco: 1950,
      comfort_hotel: 3600,
      heritage_boutique: 7800,
    },
    entryFeeEstimateINR: 0,
    localCraftOrFood: 'Swamimalai lost-wax bronzes, Thirubuvanam silk sarees, and Kumbakonam Kadappa with idli & degree coffee.',
    nearestRailhead: 'Darasuram (DSM) / Kumbakonam Station (KMU — 4 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 10,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Book an educational foundry walk with hereditary Sthapathi artisan families in Swamimalai to support intergenerational craft transmission.',
    },
    verifiedSources: [
      {
        title: 'UNESCO World Heritage — Great Living Chola Temples (Airavatesvara)',
        url: 'https://whc.unesco.org/en/list/250',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Tamil Nadu Tourism — Darasuram Airavatesvara Temple',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/airavatesvara-temple-darasuram',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/darasuram-kumbakonam.jpg',
    imageAlt: 'Stone-carved Airavatesvara Temple mandapam at Darasuram near Kumbakonam',
    photoAttribution: {
      author: "Vyacheslav Argenberg",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Darasuram,_Airavatesvara_Temple,_Mandapa_at_night_4,_India.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'pichavaram-mangroves',
    name: 'Pichavaram Mangrove Forest',
    tamilName: 'பிச்சாவரம் சதுப்பு நிலக் காடுகள்',
    district: 'Cuddalore',
    region: RegionZone.CAUVERY_DELTA,
    category: DestinationCategory.COASTAL_BACKWATER,
    isHiddenGem: true,
    typicalDemandLevel: 'Moderate',
    demandContextNote:
      'Midday weekend boating hours can be busy; sunrise (6:30–8:30 AM) rowboat circuits through narrow canals are serene.',
    balancedAlternativeIds: ['mamallapuram', 'pulicat-pazhaverkadu', 'muthupet-lagoon'],
    balancingRationale:
      'Offers an ecological wetland counterweight to temple-heavy delta itineraries, best experienced via hand-oared rowboats that produce zero noise or fuel pollution.',
    shortTagline: 'Labyrinth of 4,000+ water channels threading through Avicennia and Rhizophora mangroves.',
    description:
      'Located between the Vellar and Coleroon (Kollidam) estuaries near Chidambaram, Pichavaram spans over 1,100 hectares of mangrove islands and interconnected waterways that act as a natural bioshield along the Coromandel Coast.',
    architecturalOrEcologicalFact:
      'Designated as a Ramsar Wetland of International Importance in 2022 (Site No. 2482), supporting over 170 resident and migratory bird species.',
    estimatedVisitHours: 4,
    recommendedDays: 1,
    bestSeason: 'November to February',
    coordinates: { lat: 11.4319, lng: 79.7811 },
    estimatedDailyCostINR: {
      homestay_eco: 1700,
      comfort_hotel: 3300,
      heritage_boutique: 6000,
    },
    entryFeeEstimateINR: 250,
    localCraftOrFood: 'Chidambaram brinjal gothsu and fresh estuarine mullet meals.',
    nearestRailhead: 'Chidambaram Station (CDM — 16 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 8,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Always select the TTDC non-motorized rowboat option over motorboats to enter the narrow canopy tunnels without disturbing kingfishers and mangrove crabs.',
    },
    verifiedSources: [
      {
        title: 'Ramsar Sites Information Service — Pichavaram Mangrove (Ref 2482)',
        url: 'https://rsis.ramsar.org/ris/2482',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Tamil Nadu Tourism — Pichavaram Mangroves',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/pichavaram',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/pichavaram-mangroves.jpg',
    imageAlt: 'Pichavaram Mangrove Forest estuarine waterways in Cuddalore district',
    photoAttribution: {
      author: "Satdeep Gill",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Pichavaram_Mangrove_Forest.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'tharangambadi-tranquebar',
    name: 'Tharangambadi (Tranquebar)',
    tamilName: 'தரங்கம்பாடி',
    district: 'Mayiladuthurai',
    region: RegionZone.CAUVERY_DELTA,
    category: DestinationCategory.COASTAL_BACKWATER,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Low visitor density; quiet seaside heritage town where King Street can be walked end-to-end in 15 minutes.',
    balancedAlternativeIds: ['mamallapuram', 'thanjavur', 'rameswaram'],
    balancingRationale:
      'A peaceful coastal heritage alternative ("Land of the Singing Waves") combining 14th-century Pandya/Chola temple remains with 17th-century Danish Fort Dansborg.',
    shortTagline: '1620 Danish Fort Dansborg, early printing press history, and ozone-rich Coromandel breeze.',
    description:
      'Entered through a 1792 town gate along King Street, Tharangambadi preserves Fort Dansborg (built in 1620 by Admiral Ove Gjedde under treaty with Raghunatha Nayak of Thanjavur), the 1306 Masilamaninathar Temple, and the site where Bartholomäus Ziegenbalg established India’s first Protestant printing press in 1712.',
    architecturalOrEcologicalFact:
      'Printed the first Tamil New Testament (1714–1715) using Tamil movable type cast in Halle and Tranquebar.',
    estimatedVisitHours: 5,
    recommendedDays: 1,
    bestSeason: 'November to March',
    coordinates: { lat: 11.0289, lng: 79.8551 },
    estimatedDailyCostINR: {
      homestay_eco: 2100,
      comfort_hotel: 4200,
      heritage_boutique: 8900,
    },
    entryFeeEstimateINR: 30,
    localCraftOrFood: 'Coastal Tamil prawn masala, dry-roasted curry leaf podis, and restored colonial bungalow stays.',
    nearestRailhead: 'Mayiladuthurai Junction (MV — 30 km) / Karaikal (15 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'Moderate',
      communityBenefitScore: 8,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Explore Goldsmith Street and King Street entirely on foot; support local fisherwomen dry-fish and coastal spice collectives.',
    },
    verifiedSources: [
      {
        title: 'Tamil Nadu Department of Archaeology — Dansborg Fort Museum',
        url: 'https://www.tnarch.gov.in/',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Mayiladuthurai District Official Portal — Tharangambadi',
        url: 'https://mayiladuthurai.nic.in/tourist-place/tharangambadi/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/tharangambadi-tranquebar.jpg',
    imageAlt: '17th-century Danish Fort Dansborg overlooking the coast at Tharangambadi (Tranquebar)',
    photoAttribution: {
      author: "Esben Agersnap",
      license: "CC BY-SA 3.0",
      licenseUrl: "http://creativecommons.org/licenses/by-sa/3.0/",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Fort_Dansborg.JPG",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'muthupet-lagoon',
    name: 'Muthupet Mangrove Lagoon & Point Calimere (Kodiyakarai)',
    tamilName: 'முத்துப்பேட்டை மற்றும் கோடியக்கரை',
    district: 'Tiruvarur & Nagapattinam',
    region: RegionZone.CAUVERY_DELTA,
    category: DestinationCategory.COASTAL_BACKWATER,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Off-the-beaten-path Ramsar wetland circuit at the southern tip of the Cauvery delta.',
    balancedAlternativeIds: ['pichavaram-mangroves', 'rameswaram'],
    balancingRationale:
      'Decongests Pichavaram and Rameswaram by guiding nature travelers to the vast Muthupet lagoon boardwalks and Point Calimere blackbuck/wetland sanctuary.',
    shortTagline: 'Southern Cauvery estuary mangroves, Chola-era lighthouse ruins, and Ramsar mudflats.',
    description:
      'At the tail end of the Cauvery river system, Muthupet Lagoon and the adjacent Point Calimere (Kodiyakarai) Wildlife and Bird Sanctuary protect dry evergreen coastal forests, blackbuck antelope, and vast mudflats where thousands of Arctic waders winter.',
    architecturalOrEcologicalFact:
      'Point Calimere Wildlife and Bird Sanctuary was designated a Ramsar Site in 2002 (Ref. 1210), covering 38,500 hectares.',
    estimatedVisitHours: 6,
    recommendedDays: 1,
    bestSeason: 'November to February',
    coordinates: { lat: 10.3036, lng: 79.8266 },
    estimatedDailyCostINR: {
      homestay_eco: 1550,
      comfort_hotel: 2800,
      heritage_boutique: 5200,
    },
    entryFeeEstimateINR: 50,
    localCraftOrFood: 'Tiruvarur red-rice (Kattuyanam) dishes and delta herbal rasam.',
    nearestRailhead: 'Muthupet Station (MTT) / Tiruvarur Junction (TVR — 55 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'Moderate',
      communityBenefitScore: 8,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Follow Tamil Nadu Forest Department boardwalk routes strictly and wear muted earth tones for bird observation.',
    },
    verifiedSources: [
      {
        title: 'Ramsar Sites Information Service — Point Calimere Wildlife and Bird Sanctuary (Ref 1210)',
        url: 'https://rsis.ramsar.org/ris/1210',
        type: 'UNESCO / ASI Record',
      },
    ],
    imageUrl: '/assets/destinations/muthupet-lagoon.jpg',
    imageAlt: 'Point Calimere Wildlife and Bird Sanctuary coastal wetlands near Muthupet Lagoon',
    photoAttribution: {
      author: "Selvaganesh17",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Point_Calimere_Wildlife_and_Bird_Sanctuary_IMG_1757.jpg",
      isAuthenticPhotograph: true,
    },
  },

  // ============================================================================
  // KONGU & NILGIRI BIOSPHERE
  // ============================================================================
  {
    id: 'ooty-udhagamandalam',
    name: 'Udhagamandalam (Ooty & Nilgiri Mountain Railway)',
    tamilName: 'உதகமண்டலம் (ஊட்டி)',
    district: 'The Nilgiris',
    region: RegionZone.NILGIRIS_KONGU,
    category: DestinationCategory.HILL_FOREST,
    isHiddenGem: false,
    typicalDemandLevel: 'High',
    demandContextNote:
      'Very high vehicle and hotel demand during April–June summer season and long weekends; E-Pass vehicle regulation applies during peak windows.',
    balancedAlternativeIds: ['kotagiri-catherine-falls', 'kolli-hills', 'yercaud-shevaroy', 'meghamalai-high-wavys'],
    balancingRationale:
      'Dynamic Tourism Balancing strongly recommends staying in quieter Kotagiri (28 km away) or choosing Kolli Hills / Meghamalai during peak April–June summer weekends to avoid ghat road traffic congestion.',
    shortTagline: '2,240m Nilgiri plateau, UNESCO rack-and-pinion mountain railway, and Toda munds.',
    description:
      'Set in the heart of the Nilgiri Biosphere Reserve, Udhagamandalam is famed for the 1848 Government Botanical Garden, Doddabetta Peak (2,637m), indigenous Toda pastoral culture, and the UNESCO-listed Nilgiri Mountain Railway climbing from Mettupalayam through 16 tunnels and 250 bridges.',
    architecturalOrEcologicalFact:
      'The Nilgiri Mountain Railway (completed 1908, 1,000mm meter-gauge Abt rack system) was inscribed as part of UNESCO World Heritage Ref. 944ter in 2005.',
    estimatedVisitHours: 10,
    recommendedDays: 2,
    bestSeason: 'September to November & February to April (Off-Peak Recommended)',
    coordinates: { lat: 11.4102, lng: 76.695 },
    estimatedDailyCostINR: {
      homestay_eco: 2500,
      comfort_hotel: 5200,
      heritage_boutique: 11500,
    },
    entryFeeEstimateINR: 150,
    localCraftOrFood: 'GI-tagged Toda embroidery (Pukhoor), Nilgiri orthodox white/green tea, and homemade varkey biscuits.',
    nearestRailhead: 'Udhagamandalam (UAM) via Mettupalayam (MTP) Rack Railway',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 7,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Board the Nilgiri Mountain Railway or TNSTC hill buses from Mettupalayam/Coimbatore instead of driving private diesel cars up the 36-hairpin Kalhatti or Coonoor ghats.',
    },
    verifiedSources: [
      {
        title: 'UNESCO World Heritage — Mountain Railways of India (Nilgiri Mountain Railway Ref 944)',
        url: 'https://whc.unesco.org/en/list/944',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'The Nilgiris District Official Portal',
        url: 'https://nilgiris.nic.in/tourism/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/ooty-udhagamandalam.jpg',
    imageAlt: 'Nilgiri Mountain Railway heritage train ascending toward Udhagamandalam (Ooty)',
    photoAttribution: {
      author: "Nsmohan",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Nilgiri_Mountain_Railway.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'kotagiri-catherine-falls',
    name: 'Kotagiri & Longwood Shola Reserve',
    tamilName: 'கோத்தகிரி',
    district: 'The Nilgiris',
    region: RegionZone.NILGIRIS_KONGU,
    category: DestinationCategory.HILL_FOREST,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Retains a serene, walkable plantation and shola-forest character even when Ooty and Coonoor are near capacity.',
    balancedAlternativeIds: ['ooty-udhagamandalam', 'kodaikanal'],
    balancingRationale:
      'Located just 28 km east of Ooty at 1,847m altitude, Kotagiri shares the exact same Nilgiri microclimate, tea slopes, and shola forests with significantly lower hotel rates and road congestion.',
    shortTagline: 'Ancient Montane Shola-grassland ecology, Kodanad viewpoint, and quiet tea trails.',
    description:
      'The oldest of the three Nilgiri hill stations, Kotagiri protects the Longwood Shola—an urban pocket of primordial montane tropical stunted evergreen forest that acts as a natural sponge feeding perennial hill streams—alongside Catherine Falls and dramatic views over the Moyar Gorge from Kodanad.',
    architecturalOrEcologicalFact:
      'Longwood Shola in Kotagiri was awarded the Queen’s Commonwealth Canopy accreditation for community-led montane forest conservation.',
    estimatedVisitHours: 8,
    recommendedDays: 2,
    bestSeason: 'September to May',
    coordinates: { lat: 11.4218, lng: 76.8617 },
    estimatedDailyCostINR: {
      homestay_eco: 1950,
      comfort_hotel: 3800,
      heritage_boutique: 7900,
    },
    entryFeeEstimateINR: 30,
    localCraftOrFood: 'Small-grower Nilgiri frost tea, Badaga avarai (country bean) curry, and Kurumba forest honey.',
    nearestRailhead: 'Coonoor (ONR — 21 km) / Mettupalayam (MTP — 33 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 9,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Hire certified Longwood Shola eco-development committee guides and stay in small-holder tea estate homestays.',
    },
    verifiedSources: [
      {
        title: 'The Nilgiris District Portal — Kotagiri & Catherine Falls',
        url: 'https://nilgiris.nic.in/tourist-place/catherine-water-falls/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/kotagiri-catherine-falls.jpg',
    imageAlt: 'Catherine Falls plunging through tea estates and mist in Kotagiri, Nilgiris',
    photoAttribution: {
      author: "N. Vivekananthamoorthy",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Catherine_Falls,_Kotagiri,_Nilgiris,_Tamil_Nadu,_India.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'kolli-hills',
    name: 'Kolli Hills (Kollimalai) & Arapaleeswarar Trail',
    tamilName: 'கொல்லிமலை',
    district: 'Namakkal',
    region: RegionZone.NILGIRIS_KONGU,
    category: DestinationCategory.HILL_FOREST,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Low commercial tourism footprint; revered for medicinal flora, spice orchards, and Sangam-era Valvil Ori heritage.',
    balancedAlternativeIds: ['ooty-udhagamandalam', 'kodaikanal', 'yercaud-shevaroy'],
    balancingRationale:
      'An authentic Eastern Ghats mountain range (1,300m) for travelers seeking waterfalls (Agaya Gangai), pepper/jackfruit agro-forestry, and zero commercial commercialization.',
    shortTagline: 'Sangam-era mountains of Valvil Ori, Agaya Gangai waterfall, and medicinal herb forests.',
    description:
      'Celebrated in classical Tamil Sangam poetry as the domain of the philanthropic archer-chieftain Valvil Ori (one of the Kadai Ezhu Vallalgal), Kolli Hills rises above the Namakkal plains via 70 hairpin bends, sheltering the ancient Arapaleeswarar Temple, Agaya Gangai waterfall, and terraced pineapple, black pepper, and silver-oak groves.',
    architecturalOrEcologicalFact:
      'Inscriptions at the 12th-century Arapaleeswarar Temple record Chola endowments; the hills harbor rare traditional landraces of hill banana and minor millets.',
    estimatedVisitHours: 9,
    recommendedDays: 2,
    bestSeason: 'August to March',
    coordinates: { lat: 11.2485, lng: 78.3387 },
    estimatedDailyCostINR: {
      homestay_eco: 1600,
      comfort_hotel: 2950,
      heritage_boutique: 5200,
    },
    entryFeeEstimateINR: 20,
    localCraftOrFood: 'Kollimalai hill bananas, black pepper, wild jackfruit, and herbal Siddha infusions.',
    nearestRailhead: 'Namakkal Station (NMKL — 45 km) / Salem Junction (SA — 85 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'Moderate',
      communityBenefitScore: 9,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Buy spices, hill pineapples, and millets directly from the Semmedu weekly farmers’ shandy to support Malayali hill farmers.',
    },
    verifiedSources: [
      {
        title: 'Namakkal District Official Portal — Kolli Hills',
        url: 'https://namakkal.nic.in/tourist-place/kolli-hills/',
        type: 'District Gazetteer',
      },
      {
        title: 'Tamil Nadu Tourism — Kolli Hills',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/kolli-hills',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/kolli-hills.jpg',
    imageAlt: 'Agaya Gangai Waterfall cascading down the forested valley of Kolli Hills',
    photoAttribution: {
      author: "Dilli2040",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Agaya_Gangai.JPG",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'pollachi-anamalai',
    name: 'Pollachi & Anamalai Topslip Eco-Corridor',
    tamilName: 'பொள்ளாச்சி மற்றும் ஆனைமலை',
    district: 'Coimbatore',
    region: RegionZone.NILGIRIS_KONGU,
    category: DestinationCategory.HILL_FOREST,
    isHiddenGem: true,
    typicalDemandLevel: 'Moderate',
    demandContextNote:
      'Regulated eco-tourism entry caps at Topslip (Anamalai Tiger Reserve) prevent overcrowding.',
    balancedAlternativeIds: ['ooty-udhagamandalam', 'kodaikanal'],
    balancingRationale:
      'Provides Western Ghats rainforest treks, horn-bill sightings, and coconut-grove farmstays at the foothills of Coimbatore without high-altitude traffic jams.',
    shortTagline: 'Western Ghats Anamalai rainforests, Karian Shola trails, and Kongu farmstays.',
    description:
      'Framed by the Palakkad Gap and the southern Western Ghats, Pollachi transitions from emerald tender-coconut and nutmeg estates into the UNESCO-recognized Anamalai Tiger Reserve (Topslip and Valparai plateau), home to Lion-tailed Macaques, Great Hornbills, and Nilgiri Tahr.',
    architecturalOrEcologicalFact:
      'The Anamalai sub-cluster is inscribed under the UNESCO World Heritage Western Ghats serial nomination (2012, Ref. 1342).',
    estimatedVisitHours: 9,
    recommendedDays: 2,
    bestSeason: 'October to March',
    coordinates: { lat: 10.6583, lng: 77.0082 },
    estimatedDailyCostINR: {
      homestay_eco: 2100,
      comfort_hotel: 3900,
      heritage_boutique: 7800,
    },
    entryFeeEstimateINR: 150,
    localCraftOrFood: 'Kongunadu Arisi Paruppu Sadam (rice & lentil comfort dish), Pollachi tender coconut, and Negamam cotton sarees.',
    nearestRailhead: 'Pollachi Junction (POY) / Coimbatore Junction (CBE — 44 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 9,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Book official Tamil Nadu Forest Department guided walking trails at Karian Shola and stay in solar-powered Pollachi organic farmstays.',
    },
    verifiedSources: [
      {
        title: 'UNESCO World Heritage — Western Ghats (Anamalai Sub-Cluster Ref 1342)',
        url: 'https://whc.unesco.org/en/list/1342',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Anamalai Tiger Reserve Official Portal (TN Forest Dept)',
        url: 'https://www.atrpollachi.com/',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/pollachi-anamalai.jpg',
    imageAlt: 'Topslip evergreen forest landscape in Anamalai Tiger Reserve near Pollachi',
    photoAttribution: {
      author: "Jaseem Hamza",
      license: "CC BY 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by/3.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Topslip,_Anamalai_Tiger_Reserve_-_panoramio.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'yercaud-shevaroy',
    name: 'Yercaud & Shevaroy Shade-Coffee Estates',
    tamilName: 'ஏற்காடு (சேர்வராயன் மலை)',
    district: 'Salem',
    region: RegionZone.NILGIRIS_KONGU,
    category: DestinationCategory.HILL_FOREST,
    isHiddenGem: false,
    typicalDemandLevel: 'Moderate',
    demandContextNote:
      'Busy on Bengaluru/Salem weekend drives, but weekday coffee estate walks and National Orchidarium visits are relaxed.',
    balancedAlternativeIds: ['ooty-udhagamandalam', 'kolli-hills', 'jawadhu-hills'],
    balancingRationale:
      'Accessible 1,515m hill station only 30 km from Salem Junction railhead, cutting highway travel emissions by half for northern/central Tamil Nadu travelers.',
    shortTagline: 'Shade-grown Arabica coffee estates, Botanical Survey Orchidarium, and Shevaroy viewpoints.',
    description:
      'Perched in the Shevaroy (Servarayan) Hills of the Eastern Ghats, Yercaud blends 19th-century shade-grown coffee, silver oak, and black pepper estates with the Botanical Survey of India’s National Orchidarium (hosting rare endemic orchids including the Kurinji and Ladies’ Slipper).',
    architecturalOrEcologicalFact:
      'The National Orchidarium and Experimental Garden in Yercaud was established by the Botanical Survey of India in 1963 across 18.4 hectares.',
    estimatedVisitHours: 7,
    recommendedDays: 2,
    bestSeason: 'September to March',
    coordinates: { lat: 11.7753, lng: 78.2093 },
    estimatedDailyCostINR: {
      homestay_eco: 1900,
      comfort_hotel: 3600,
      heritage_boutique: 7200,
    },
    entryFeeEstimateINR: 30,
    localCraftOrFood: 'Single-estate Shevaroy shade-grown Arabica coffee, hill star-fruit, and Salem Thattuvadai Set.',
    nearestRailhead: 'Salem Junction (SA — 32 km, connected by frequent hill buses)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 8,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Choose bird-friendly shade-coffee estate homestays that intercrop native jackfruit, orange, and clove trees rather than monoculture clearings.',
    },
    verifiedSources: [
      {
        title: 'Salem District Official Portal — Yercaud',
        url: 'https://salem.nic.in/tourist-place/yercaud/',
        type: 'District Gazetteer',
      },
      {
        title: 'Tamil Nadu Tourism — Yercaud',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/yercaud',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/yercaud-shevaroy.jpg',
    imageAlt: 'Emerald Lake surrounded by wooded Shevaroy Hills in Yercaud',
    photoAttribution: {
      author: "YoshiniSivakumar 123",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Yercaud_lake_view.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'chennimalai-bhavani',
    name: 'Bhavani & Chennimalai Handloom Craft Cluster',
    tamilName: 'பவானி மற்றும் சென்னிமலை',
    district: 'Erode',
    region: RegionZone.NILGIRIS_KONGU,
    category: DestinationCategory.RURAL_CRAFT,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Genuine rural artisan corridor rarely visited by mainstream tour operators; high direct impact for weaving cooperatives.',
    balancedAlternativeIds: ['kanchipuram', 'ooty-udhagamandalam'],
    balancingRationale:
      'Breaks up the long transit between Chennai/Salem and Coimbatore/Nilgiris with an authentic Kongu handloom, river-confluence (Kooduthurai), and turmeric heritage stop.',
    shortTagline: 'GI-tagged Bhavani Jamakkalam dhurrie weavers, Chennimalai jacquard looms, and Erode turmeric.',
    description:
      'At the confluence of the Cauvery, Bhavani, and mystic Amudha rivers (Bhavani Kooduthurai), this Erode craft cluster is the birthplace of the GI-tagged Bhavani Jamakkalam—vibrant, heavy-gauge striped cotton carpets woven on pit and frame looms—alongside Chennimalai’s famed jacquard bedsheets and Erode’s GI-tagged Manjal (turmeric) markets.',
    architecturalOrEcologicalFact:
      'Bhavani Jamakkalam was among the earliest Tamil Nadu handicrafts to receive Geographical Indication (GI) registration (2005–06).',
    estimatedVisitHours: 5,
    recommendedDays: 1,
    bestSeason: 'October to March',
    coordinates: { lat: 11.4452, lng: 77.6841 },
    estimatedDailyCostINR: {
      homestay_eco: 1550,
      comfort_hotel: 2850,
      heritage_boutique: 5100,
    },
    entryFeeEstimateINR: 0,
    localCraftOrFood: 'GI-tagged Bhavani Jamakkalam cotton rugs, Erode Manjal (turmeric), and Kongu Kambu (pearl millet) dosai.',
    nearestRailhead: 'Erode Junction (ED — 15 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 10,
      ecoSensitivity: 'Standard',
      greenTravelTip:
        'Every handwoven Bhavani Jamakkalam purchased directly from a weaver cooperative saves powerloom electricity and sustains handloom artisan households.',
    },
    verifiedSources: [
      {
        title: 'Erode District Official Portal — Tourism & Handlooms',
        url: 'https://erode.nic.in/tourism/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/chennimalai-bhavani.jpg',
    imageAlt: 'Hilltop Murugan temple gopuram at Chennimalai in Erode district',
    photoAttribution: {
      author: "Puhazhendhi duraisamy",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Chennimalai_temple.jpg",
      isAuthenticPhotograph: true,
    },
  },

  // ============================================================================
  // PANDYA HEARTLAND & CHETTINAD
  // ============================================================================
  {
    id: 'madurai',
    name: 'Madurai (Meenakshi Amman & Keeladi Sangam Trail)',
    tamilName: 'மதுரை மற்றும் கீழடி',
    district: 'Madurai & Sivaganga',
    region: RegionZone.PANDYA_SOUTH,
    category: DestinationCategory.CULINARY_CULTURE,
    isHiddenGem: false,
    typicalDemandLevel: 'High',
    demandContextNote:
      'High year-round footfall inside the central Chithirai streets; combining with the Keeladi Museum (13 km) balances urban density.',
    balancedAlternativeIds: ['chettinad-karaikudi', 'sittanavasal-pudukottai', 'kalugumalai-vettuvan-koil'],
    balancingRationale:
      'Pair early-morning Madurai heritage walks with the world-class Keeladi Archaeological Museum (13 km) or stay in spacious Chettinad heritage mansions (85 km) to reduce inner-city hotel congestion.',
    shortTagline: '2,600-year-old Vaigai river civilization, towering gopurams, and Keeladi Sangam excavations.',
    description:
      'One of South Asia’s oldest continuously inhabited cities, structured like a lotus around the Meenakshi Sundareswarar Temple and the 1636 Indo-Saracenic Thirumalai Nayakkar Mahal. Just 13 km southeast on the Vaigai banks stands the Keeladi Museum, showcasing 6th-century BCE Sangam-era urban brick structures, Tamil-Brahmi inscribed potsherds, carnelian beads, and weaving spindles.',
    architecturalOrEcologicalFact:
      'Accelerator Mass Spectrometry (AMS) carbon dating of Keeladi artifacts places urbanized Tamil-Brahmi literacy in the Vaigai valley back to ~580 BCE.',
    estimatedVisitHours: 10,
    recommendedDays: 2,
    bestSeason: 'October to March',
    coordinates: { lat: 9.9195, lng: 78.1193 },
    estimatedDailyCostINR: {
      homestay_eco: 2100,
      comfort_hotel: 4200,
      heritage_boutique: 9400,
    },
    entryFeeEstimateINR: 50,
    localCraftOrFood: 'GI-tagged Madurai Malli (jasmine), Sungudi tie-and-dye cotton sarees, Jigarthanda (almond-gum & sarsaparilla cooler), and Paruthi Paal (cottonseed milk).',
    nearestRailhead: 'Madurai Junction (MDU)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 9,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Take an early 6:00 AM walking tour of the Chithirai concentric streets and Pudhu Mandapam tailors before motor traffic peaks.',
    },
    verifiedSources: [
      {
        title: 'Tamil Nadu Department of Archaeology — Keeladi Excavations & Museum',
        url: 'https://www.tnarch.gov.in/keeladi',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Tamil Nadu Tourism — Madurai Official Guide',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/madurai',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/madurai.jpg',
    imageAlt: 'Polychrome West Tower gopuram of Meenakshi Amman Temple in Madurai',
    photoAttribution: {
      author: "Mamichaelraj",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:MEENAKSHI_TEMPLE-_WEST_TOWER.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'chettinad-karaikudi',
    name: 'Chettinad (Karaikudi, Kanadukathan & Athangudi)',
    tamilName: 'செட்டிநாடு (காரைக்குடி மற்றும் கானாடுகாத்தான்)',
    district: 'Sivaganga',
    region: RegionZone.PANDYA_SOUTH,
    category: DestinationCategory.HERITAGE,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Sprawling network of 73+ heritage villages with wide grid streets and very low tourist crowding.',
    balancedAlternativeIds: ['madurai', 'thanjavur'],
    balancingRationale:
      'Located equidistant (85–90 km) between Madurai and Thanjavur/Trichy, Chettinad distributes visitors into rural palatial homestays where tourism revenue directly funds heritage conservation.',
    shortTagline: 'Palatial Nagarathar courtyard mansions, handmade Athangudi tiles, and heirloom spice cuisine.',
    description:
      'Across villages such as Kanadukathan, Pallathur, Kothamangalam, and Karaikudi, the mercantile Nagarathar community built extraordinary 19th- and early-20th-century mansions featuring rainwater-harvesting central courtyards (valavu), egg-white lime plaster (chepauk), Burma teak pillars, and GI-tagged Athangudi glass-and-oxide floor tiles.',
    architecturalOrEcologicalFact:
      'Included on the UNESCO World Heritage Tentative List ("Chettinad, Village Clusters of the Tamil Merchants", 2014); mansions were engineered around passive cooling and underground rainwater cisterns.',
    estimatedVisitHours: 9,
    recommendedDays: 2,
    bestSeason: 'October to March',
    coordinates: { lat: 10.0731, lng: 78.7804 },
    estimatedDailyCostINR: {
      homestay_eco: 2300,
      comfort_hotel: 4400,
      heritage_boutique: 9800,
    },
    entryFeeEstimateINR: 100,
    localCraftOrFood: 'GI-tagged Chettinad Kottan (palm-leaf baskets), Athangudi handmade floor tiles, Kandangi cotton sarees, and Chettinad kavuni arisi (black rice pudding) & pepper kuzhambu.',
    nearestRailhead: 'Karaikudi Junction (KKDI) / Chettinad Station (CTND)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 10,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Stay in family-preserved Chettinad heritage mansions and visit the M.Rm.Rm. Cultural Foundation to support women’s Kottan basketry and Kandangi weaving.',
    },
    verifiedSources: [
      {
        title: 'UNESCO World Heritage Tentative List — Chettinad Village Clusters (Ref 5920)',
        url: 'https://whc.unesco.org/en/tentativelists/5920/',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Tamil Nadu Tourism — Chettinad',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/chettinad',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/chettinad-karaikudi.jpg',
    imageAlt: 'Carved colonnade and interior courtyard of Chettinad Mansion in Kanadukathan',
    photoAttribution: {
      author: "Koshy Koshy",
      license: "CC BY 2.0",
      licenseUrl: "https://creativecommons.org/licenses/by/2.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Chettinad_Mansion_Kanadukathan.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'kodaikanal',
    name: 'Kodaikanal (Palani Hills)',
    tamilName: 'கொடைக்கானல்',
    district: 'Dindigul',
    region: RegionZone.PANDYA_SOUTH,
    category: DestinationCategory.HILL_FOREST,
    isHiddenGem: false,
    typicalDemandLevel: 'High',
    demandContextNote:
      'High summer (April–June) and holiday weekend demand around Kodai Lake; outer forest trails (Poombarai, Mannavanur) are calmer.',
    balancedAlternativeIds: ['meghamalai-high-wavys', 'kotagiri-catherine-falls', 'kolli-hills'],
    balancingRationale:
      'When Kodaikanal’s town center experiences peak vehicle entry limits, our Dynamic Balancing Engine recommends Meghamalai (Theni district) or Mannavanur eco-sheep-farm trails.',
    shortTagline: '2,133m Palani Hills sky-island, shola-grassland lakes, and historic solar observatory.',
    description:
      'Crowned the "Princess of Hill Stations" in the upper Palani Hills, Kodaikanal surrounds a star-shaped 1863 lake with high-altitude shola forests, Coaker’s Walk cliffside panoramas, Pillar Rocks, the 1899 Kodaikanal Solar Observatory, and the terraced garlic-and-carrot farming villages of Poombarai and Mannavanur.',
    architecturalOrEcologicalFact:
      'The Kodaikanal Solar Observatory (1899) is where John Evershed discovered radial sunspot motion (the Evershed Effect) in 1909.',
    estimatedVisitHours: 10,
    recommendedDays: 2,
    bestSeason: 'September to November & February to April',
    coordinates: { lat: 10.2381, lng: 77.4892 },
    estimatedDailyCostINR: {
      homestay_eco: 2400,
      comfort_hotel: 5100,
      heritage_boutique: 10800,
    },
    entryFeeEstimateINR: 100,
    localCraftOrFood: 'GI-tagged Kodaikanal Malai Poondu (hill garlic with high allicin), artisanal hill plums, pears, and homemade chocolates.',
    nearestRailhead: 'Kodai Road Station (KQN — 80 km) / Dindigul Junction (DG — 95 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'Moderate',
      communityBenefitScore: 7,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Cycle the 5 km Kodai Lake perimeter path and avoid driving private vehicles into fragile Berijam Lake forest zones without forest department bus permits.',
    },
    verifiedSources: [
      {
        title: 'Dindigul District Official Portal — Kodaikanal',
        url: 'https://dindigul.nic.in/tourist-place/kodaikanal/',
        type: 'District Gazetteer',
      },
      {
        title: 'Tamil Nadu Tourism — Kodaikanal',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/kodaikanal',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/kodaikanal.jpg',
    imageAlt: 'Star-shaped Kodaikanal Lake framed by the Palani Hills',
    photoAttribution: {
      author: "Devasenathipathi1957",
      license: "CC BY-SA 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Kodaikanal_Lake_2.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'meghamalai-high-wavys',
    name: 'Meghamalai (High Wavys Mountains & Cloudlands)',
    tamilName: 'மேகமலை (பச்சைக் குமரி)',
    district: 'Theni',
    region: RegionZone.PANDYA_SOUTH,
    category: DestinationCategory.HILL_FOREST,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Strictly regulated forest check-post timings (6 AM–6 PM) keep traffic minimal and preserve wildlife tranquility.',
    balancedAlternativeIds: ['kodaikanal', 'ooty-udhagamandalam'],
    balancingRationale:
      'Located in adjacent Theni district (~115 km from Madurai), Meghamalai delivers 1,500m cloud-kissed tea estates, six high-altitude dams, and Western Ghats biodiversity with a fraction of Kodaikanal’s crowd density.',
    shortTagline: 'Serene Western Ghats cloud-forest tea estates, Highwavys lakes, and cardamom valleys.',
    description:
      'Known in Tamil literature as Paccha Kumari, the Meghamalai ("High Wavys") mountain range rises to 1,500 meters above the Cumbum grape-and-cardamom valley. Dotted with Highwavys, Manalar, Venniar, and Iravangalar reservoirs and surrounded by the Srivilliputhur–Meghamalai Tiger Reserve, it is one of South India’s quietest high-altitude sanctuaries.',
    architecturalOrEcologicalFact:
      'Part of the Srivilliputhur–Meghamalai Tiger Reserve (notified 2021), forming a critical wildlife corridor between Periyar and Grizzled Squirrel sanctuaries.',
    estimatedVisitHours: 8,
    recommendedDays: 2,
    bestSeason: 'September to March',
    coordinates: { lat: 9.6961, lng: 77.3994 },
    estimatedDailyCostINR: {
      homestay_eco: 1850,
      comfort_hotel: 3400,
      heritage_boutique: 6500,
    },
    entryFeeEstimateINR: 50,
    localCraftOrFood: 'Cumbum Valley Paneer Thratchai (GI-tagged Muscat grapes), Bodinayakanur green cardamom, and estate black tea.',
    nearestRailhead: 'Theni Station (TENI — 45 km) / Madurai Junction (MDU — 120 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'Moderate',
      communityBenefitScore: 9,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Cross the Chinnamanur forest check-post well before 4:30 PM; night driving and horn blowing are prohibited to protect elephants and Nilgiri langurs.',
    },
    verifiedSources: [
      {
        title: 'Theni District Official Portal — Meghamalai',
        url: 'https://theni.nic.in/tourist-place/meghamalai/',
        type: 'District Gazetteer',
      },
      {
        title: 'Tamil Nadu Tourism — Meghamalai',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/meghamalai',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/meghamalai-high-wavys.jpg',
    imageAlt: 'Highwavys mountain slopes and tea estate village in Meghamalai',
    photoAttribution: {
      author: "Roshan Gracious",
      license: "CC0",
      licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Meghamalai_Homes_for_Estate_Workers_(%E0%AE%AE%E0%AF%87%E0%AE%95%E0%AE%AE%E0%AE%B2%E0%AF%88).jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'sittanavasal-pudukottai',
    name: 'Sittanavasal Cave Frescoes & Kudumiyanmalai',
    tamilName: 'சித்தன்னவாசல் மற்றும் குடுமியான்மலை',
    district: 'Pudukkottai',
    region: RegionZone.PANDYA_SOUTH,
    category: DestinationCategory.HERITAGE,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Very low visitor numbers; peaceful monolithic hillock surrounded by megalithic burial urn sites.',
    balancedAlternativeIds: ['madurai', 'thanjavur', 'mamallapuram'],
    balancingRationale:
      'Positioned right between Trichy/Thanjavur and Chettinad/Madurai, Sittanavasal showcases 7th–9th century Jain rock-cut frescoes and musical inscriptions without queues.',
    shortTagline: '7th-century Pandya-era Jain lotus-pond frescoes, Eladipattam beds, and musical inscriptions.',
    description:
      'Sittanavasal features the Arivar Koil rock-cut Jain cave temple adorned with rare vegetable-and-mineral tempera murals depicting the Samavasarana (lotus tank with bhavyas, swans, fishes, and makaras), plus the hilltop Eladipattam cavern containing 17 polished stone beds with 2nd-century BCE Tamil-Brahmi inscriptions. Nearby Kudumiyanmalai preserves a unique 7th-century Pallava/Pandya treatise on classical musical notes (swaras) carved into rock.',
    architecturalOrEcologicalFact:
      'The Samavasarana ceiling fresco at Sittanavasal uses natural lime, kaolin, yellow ochre, lampblack, and terre verte pigments applied via fresco-secco technique.',
    estimatedVisitHours: 5,
    recommendedDays: 1,
    bestSeason: 'October to March',
    coordinates: { lat: 10.4563, lng: 78.7256 },
    estimatedDailyCostINR: {
      homestay_eco: 1500,
      comfort_hotel: 2800,
      heritage_boutique: 5400,
    },
    entryFeeEstimateINR: 25,
    localCraftOrFood: 'Pudukkottai millet murukku and traditional clay terracotta horses (Aiyanar shrines).',
    nearestRailhead: 'Pudukkottai Station (PDKT — 16 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 8,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Never use camera flash inside Arivar Koil; light exposure degrades the ancient mineral pigments.',
    },
    verifiedSources: [
      {
        title: 'Pudukkottai District Official Portal — Sittanavasal',
        url: 'https://pudukkottai.nic.in/tourist-place/sittanavasal/',
        type: 'District Gazetteer',
      },
      {
        title: 'Archaeological Survey of India — Trichy Circle',
        url: 'https://asitrichycircle.in/',
        type: 'UNESCO / ASI Record',
      },
    ],
    imageUrl: '/assets/destinations/sittanavasal-pudukottai.jpg',
    imageAlt: 'Rock-cut entrance of Arivar Koil cave monument at Sittanavasal, Pudukkottai',
    photoAttribution: {
      author: "Thamizhpparithi Maari",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:A_aesthetic_entrance_in_Sittanavasal.JPG",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'srirangam-trichy',
    name: 'Srirangam Island & Tiruchirappalli Rockfort',
    tamilName: 'ஸ்ரீரங்கம் மற்றும் திருச்சிராப்பள்ளி மலைக்கோட்டை',
    district: 'Tiruchirappalli',
    region: RegionZone.CAUVERY_DELTA,
    category: DestinationCategory.HERITAGE,
    isHiddenGem: false,
    typicalDemandLevel: 'Moderate',
    demandContextNote:
      'Active living temple-town across 156 acres; outer concentric streets (Uthira & Chithira Veedhis) feel like a self-contained historic town.',
    balancedAlternativeIds: ['thanjavur', 'madurai', 'sittanavasal-pudukottai'],
    balancingRationale:
      'Central rail junction of Tamil Nadu; ideal hub for low-carbon train-based itineraries connecting Chola Delta, Chettinad, and Pandya circuits.',
    shortTagline: '7-prakaram river-island temple city between the Cauvery and Kollidam rivers, plus 83m Jurassic Rockfort.',
    description:
      'Bounded by the branching Cauvery and Kollidam rivers, Srirangam’s Sri Ranganathaswamy Temple is the largest functioning Hindu temple complex in the world, enclosed by seven concentric walled courtyards (prakarams) and 21 gopurams. Across the river rises the 3.8-billion-year-old charnockite Rockfort, housing a 6th-century Pallava cave temple.',
    architecturalOrEcologicalFact:
      'Includes the 1st-century CE Kallanai (Grand Anicut) built by Karikala Chola just 20 km east, recognized by the International Commission on Irrigation and Drainage as a World Heritage Irrigation Structure.',
    estimatedVisitHours: 7,
    recommendedDays: 1,
    bestSeason: 'October to March',
    coordinates: { lat: 10.8624, lng: 78.6901 },
    estimatedDailyCostINR: {
      homestay_eco: 1850,
      comfort_hotel: 3600,
      heritage_boutique: 7200,
    },
    entryFeeEstimateINR: 20,
    localCraftOrFood: 'Srirangam puliyodharai (spiced tamarind rice), Woraiyur handloom cotton sarees, and pith (sholapith) temple models.',
    nearestRailhead: 'Srirangam (SRGM) & Tiruchirappalli Junction (TPJ)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 8,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Use the suburban rail link between Tiruchirappalli Junction and Srirangam Station (12 minutes) and walk the seven concentric prakarams.',
    },
    verifiedSources: [
      {
        title: 'UNESCO World Heritage Tentative List — Sri Ranganathaswamy Temple, Srirangam (Ref 5894)',
        url: 'https://whc.unesco.org/en/tentativelists/5894/',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Tiruchirappalli District Official Portal',
        url: 'https://tiruchirappalli.nic.in/tourism/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/srirangam-trichy.jpg',
    imageAlt: 'Towering gopuram and concentric enclosures of Sri Ranganathaswamy Temple, Srirangam',
    photoAttribution: {
      author: "Saimohan311",
      license: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Srirangam_temple_pic_by_SM_03.jpg",
      isAuthenticPhotograph: true,
    },
  },

  // ============================================================================
  // SOUTHERN COAST & GULF OF MANNAR
  // ============================================================================
  {
    id: 'rameswaram',
    name: 'Rameswaram & Pamban Island (Dhanushkodi)',
    tamilName: 'இராமேஸ்வரம் மற்றும் தனுஷ்கோடி',
    district: 'Ramanathapuram',
    region: RegionZone.GULF_MANNAR,
    category: DestinationCategory.COASTAL_BACKWATER,
    isHiddenGem: false,
    typicalDemandLevel: 'High',
    demandContextNote:
      'High pilgrimage footfall at Ramanathaswamy Temple and weekend afternoon queues at Dhanushkodi tip.',
    balancedAlternativeIds: ['manapad-kulasekarapattinam', 'kalugumalai-vettuvan-koil', 'tharangambadi-tranquebar'],
    balancingRationale:
      'Visit Dhanushkodi at 6:30 AM opening and pair with the Gulf of Mannar Marine Biosphere interpretation center at Mandapam or coastal Manapad to avoid peak midday crowds.',
    shortTagline: '1,219m sandstone temple corridors, Pamban sea bridge, and the confluence of two seas at Dhanushkodi.',
    description:
      'Connected to the mainland by the Pamban rail and road bridges across the Palk Strait, Rameswaram Island features the longest pillared sandstone temple corridor in the world (1,212 carved pillars stretching 1,219 meters), the Dr. A.P.J. Abdul Kalam Memorial, and the windswept sandbar of Dhanushkodi where the Bay of Bengal meets the Indian Ocean.',
    architecturalOrEcologicalFact:
      'Borders the Gulf of Mannar Biosphere Reserve (10,500 sq km across 21 coral islands), recognized under UNESCO’s Man and the Biosphere (MAB) Programme in 2001.',
    estimatedVisitHours: 9,
    recommendedDays: 2,
    bestSeason: 'October to March',
    coordinates: { lat: 9.2876, lng: 79.3129 },
    estimatedDailyCostINR: {
      homestay_eco: 2100,
      comfort_hotel: 4300,
      heritage_boutique: 8400,
    },
    entryFeeEstimateINR: 50,
    localCraftOrFood: 'Palm-leaf (Panai Olai) craftwork, Karupatti (palm jaggery) sweets, and Palk Bay seer fish curry.',
    nearestRailhead: 'Rameswaram (RMM) / Mandapam (MMM)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 8,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Never purchase sea shells or coral fragments from beachside stalls; collecting marine specimens in the Gulf of Mannar Biosphere is illegal and harms reef recovery.',
    },
    verifiedSources: [
      {
        title: 'UNESCO Man and the Biosphere (MAB) — Gulf of Mannar Biosphere Reserve',
        url: 'https://www.unesco.org/en/mab/gulf-mannar',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Ramanathapuram District Official Portal — Tourism',
        url: 'https://ramanathapuram.nic.in/tourism/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/rameswaram.jpg',
    imageAlt: 'Historic Pamban Sea Bridge crossing the Palk Strait toward Rameswaram Island',
    photoAttribution: {
      author: "Thachan.makan",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Pamban_Bridge_2009.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'kalugumalai-vettuvan-koil',
    name: 'Kalugumalai (Vettuvan Koil Monolith & Jain Reliefs)',
    tamilName: 'கழுகுமலை வெட்டுவான் கோயில்',
    district: 'Thoothukudi',
    region: RegionZone.GULF_MANNAR,
    category: DestinationCategory.HERITAGE,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Quiet, deeply atmospheric rock-cut hillock between Madurai and Tirunelveli/Kanyakumari with minimal visitor crowds.',
    balancedAlternativeIds: ['madurai', 'rameswaram', 'mamallapuram'],
    balancingRationale:
      'Often called the "Ellora of the South," Kalugumalai rewards heritage travelers driving down NH-44 between Madurai and Kanyakumari with world-class 8th-century Early Pandya sculpture in complete peace.',
    shortTagline: '8th-century top-down monolithic Pandya temple and 100+ rock-cut Jain Tirthankara reliefs.',
    description:
      'Carved from the top downward out of a single granite cliff during the 8th century CE under Early Pandya kings, Vettuvan Koil ("Sculptor’s Heaven") features exquisite friezes of Uma-Maheswara, Dakshinamurti playing the mridangam, and playful bhuta-ganas. On the adjacent flank of the hill lies a sweeping rock face carved with over 100 Jain Tirthankaras and Yakshi Ambika panels with Vatteluttu inscriptions.',
    architecturalOrEcologicalFact:
      'Excavated from a 7.5m deep rectangular trench cut straight into the living granite ridge of Kalugumalai.',
    estimatedVisitHours: 4,
    recommendedDays: 1,
    bestSeason: 'October to March',
    coordinates: { lat: 9.1477, lng: 77.7056 },
    estimatedDailyCostINR: {
      homestay_eco: 1450,
      comfort_hotel: 2700,
      heritage_boutique: 5000,
    },
    entryFeeEstimateINR: 0,
    localCraftOrFood: 'Kovilpatti GI-tagged Kadalai Mittai (groundnut & Vellam brittle) and Karasev.',
    nearestRailhead: 'Kovilpatti Station (CVP — 21 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 9,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Reachable in 30 minutes via frequent town buses from Kovilpatti railhead; pick up GI-certified Kovilpatti Kadalai Mittai from local cottage units.',
    },
    verifiedSources: [
      {
        title: 'Thoothukudi District Official Portal — Kalugumalai',
        url: 'https://thoothukudi.nic.in/tourist-place/kalugumalai/',
        type: 'District Gazetteer',
      },
      {
        title: 'Tamil Nadu Department of Archaeology — Protected Monuments',
        url: 'https://www.tnarch.gov.in/',
        type: 'UNESCO / ASI Record',
      },
    ],
    imageUrl: '/assets/destinations/kalugumalai-vettuvan-koil.jpg',
    imageAlt: '8th-century monolithic Vettuvan Koil rock-cut temple at Kalugumalai',
    photoAttribution: {
      author: "Balajijagadesh",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Vettuvan_Koil.JPG",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'manapad-kulasekarapattinam',
    name: 'Manapad Coastal Headland & Korkai-Adichanallur Circuit',
    tamilName: 'மணப்பாடு மற்றும் ஆதிச்சநல்லூர்',
    district: 'Thoothukudi',
    region: RegionZone.GULF_MANNAR,
    category: DestinationCategory.COASTAL_BACKWATER,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Peaceful windswept sandstone headland on the Gulf of Mannar; uncrowded even during peak holiday periods.',
    balancedAlternativeIds: ['rameswaram', 'kanyakumari'],
    balancingRationale:
      'Provides a serene coastal alternative between Rameswaram and Kanyakumari, combining dramatic cross-shaped wave formations, palm-leaf craft villages, and the Iron Age Adichanallur archaeological museum.',
    shortTagline: 'Sandstone sea cliffs, palm-leaf craft cooperatives, and 3,000-year-old Adichanallur urns.',
    description:
      'Manapad juts into the Gulf of Mannar on a natural terraced sandstone headland cooled by cross-winds from two monsoons. Around its quiet lanes stand pastel coastal homes and the Manapad Palm Leaf Workers’ Cooperative. Inland along the Thamirabarani river valley lie Korkai (the ancient Pandya pearl-fishery port mentioned by Ptolemy and the Periplus) and the Adichanallur Iron Age archaeological site.',
    architecturalOrEcologicalFact:
      'Manapad’s unique headland bathymetry creates year-round wave curls and cross-currents, making it one of South India’s premier wind-surfing and surfing bays.',
    estimatedVisitHours: 6,
    recommendedDays: 1,
    bestSeason: 'October to March',
    coordinates: { lat: 8.3758, lng: 78.0625 },
    estimatedDailyCostINR: {
      homestay_eco: 1650,
      comfort_hotel: 3100,
      heritage_boutique: 5800,
    },
    entryFeeEstimateINR: 0,
    localCraftOrFood: 'Udangudi GI-tagged Panangkarupatti (palm jaggery), Manapad palm-leaf baskets, and Thoothukudi macaroon (cashew-egg meringue).',
    nearestRailhead: 'Tiruchendur Station (TCN — 18 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 10,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Purchase Udangudi palm jaggery and woven palm-leaf boxes directly from the women’s cooperative society in Manapad village.',
    },
    verifiedSources: [
      {
        title: 'Thoothukudi District Official Portal — Manapad',
        url: 'https://thoothukudi.nic.in/tourist-place/manapad/',
        type: 'District Gazetteer',
      },
      {
        title: 'Tamil Nadu Tourism — Manapad Beach',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/manapad-beach',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/manapad-kulasekarapattinam.jpg',
    imageAlt: 'Coastal Holy Cross Church and sandy headland at Manapad on the Gulf of Mannar',
    photoAttribution: {
      author: "தகவலுழவன்",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Manapad-Manavai-seashore-catholic-church-Thoothukudi-district-TamilNadu.JPG",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'pattamadai-kalakad-mundanthurai',
    name: 'Pattamadai Silk-Mat Village & Kalakad Mundanthurai (KMTR)',
    tamilName: 'பத்தமடை மற்றும் களக்காடு முண்டந்துறை',
    district: 'Tirunelveli',
    region: RegionZone.GULF_MANNAR,
    category: DestinationCategory.RURAL_CRAFT,
    isHiddenGem: true,
    typicalDemandLevel: 'Low',
    demandContextNote:
      'Intimate riverside craft village and quiet Western Ghats riverine reserve along the perennial Thamirabarani.',
    balancedAlternativeIds: ['kanyakumari', 'kodaikanal', 'madurai'],
    balancingRationale:
      'Combines UNESCO-listed Agasthyamalai Biosphere riverine forests with the world’s finest reed-grass weaving tradition on the banks of the Thamirabarani River.',
    shortTagline: 'GI-tagged Korai silk-grass mats along the Thamirabarani & Agasthyamalai Biosphere foothills.',
    description:
      'Along the copper-rich Thamirabarani river, artisans in Pattamadai soak wild korai sedge grass (Cyperus pangorei) in running river water for weeks before splitting each stalk into thread-fine filaments and weaving 100- to 140-count Pattamadai Pai mats as supple as silk. Just upstream rises the Kalakad Mundanthurai Tiger Reserve (KMTR), known as the "River Sanctuary" for feeding seven perennial rivers.',
    architecturalOrEcologicalFact:
      'A historic Pattamadai fine korai mat was presented at Queen Elizabeth II’s 1953 coronation; KMTR forms part of the UNESCO Agasthyamalai Biosphere Reserve (2016).',
    estimatedVisitHours: 7,
    recommendedDays: 2,
    bestSeason: 'October to March',
    coordinates: { lat: 8.6683, lng: 77.5844 },
    estimatedDailyCostINR: {
      homestay_eco: 1700,
      comfort_hotel: 3200,
      heritage_boutique: 6200,
    },
    entryFeeEstimateINR: 50,
    localCraftOrFood: 'GI-tagged Pattamadai Fine Korai Mats, Karukurichi clay pottery, and Tirunelveli Iruttu Kadai wheat halwa & Sodhi stew.',
    nearestRailhead: 'Cheranmahadevi (SMD — 4 km) / Tirunelveli Junction (TEN — 24 km)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 10,
      ecoSensitivity: 'High (Biosphere/Wetland)',
      greenTravelTip:
        'Visit the Pattamadai Fine Mat Weavers Cooperative Society to observe the natural river-soaking and vegetable-dyeing process.',
    },
    verifiedSources: [
      {
        title: 'UNESCO Man and the Biosphere — Agasthyamalai Biosphere Reserve',
        url: 'https://www.unesco.org/en/mab/agasthyamalai',
        type: 'UNESCO / ASI Record',
      },
      {
        title: 'Tirunelveli District Official Portal — Tourism & Pattamadai',
        url: 'https://tirunelveli.nic.in/tourism/',
        type: 'District Gazetteer',
      },
    ],
    imageUrl: '/assets/destinations/pattamadai-kalakad-mundanthurai.jpg',
    imageAlt: 'Perennial Thamirabarani River flowing near Pattamadai and Kalakad Mundanthurai',
    photoAttribution: {
      author: "Pandiaeee",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Thamirabarani.jpg",
      isAuthenticPhotograph: true,
    },
  },
  {
    id: 'kanyakumari',
    name: 'Kanyakumari & Padmanabhapuram Wooden Palace Circuit',
    tamilName: 'கன்னியாகுமரி மற்றும் திருவள்ளுவர் சிலை',
    district: 'Kanyakumari',
    region: RegionZone.GULF_MANNAR,
    category: DestinationCategory.COASTAL_BACKWATER,
    isHiddenGem: false,
    typicalDemandLevel: 'High',
    demandContextNote:
      'High sunrise/sunset crowd density at Triveni Sangamam pier; Chitharal Jain Rock Monuments and Vattakottai Fort (6 km) offer peaceful escapes.',
    balancedAlternativeIds: ['manapad-kulasekarapattinam', 'pattamadai-kalakad-mundanthurai', 'kalugumalai-vettuvan-koil'],
    balancingRationale:
      'Balance sunrise at the 133-foot Thiruvalluvar Statue and Vivekananda Rock Memorial by spending the afternoon at the quiet coastal granite bastion of Vattakottai Fort (6 km) or the 9th-century Chitharal hillock.',
    shortTagline: 'Southernmost cape of mainland India, 133-ft Thiruvalluvar Statue, and Vattakottai coastal fort.',
    description:
      'At the southernmost tip of peninsular India where the Arabian Sea, Bay of Bengal, and Indian Ocean converge, Kanyakumari is anchored by the 133-foot stone statue of classical poet-philosopher Thiruvalluvar (representing the 133 chapters of the Tirukkural), the Vivekananda Rock Memorial, and the 18th-century seaside granite Vattakottai Fort framed by the Western Ghats.',
    architecturalOrEcologicalFact:
      'The 133-foot (40.5m) Thiruvalluvar Statue, sculpted by Dr. V. Ganapati Sthapati and inaugurated on January 1, 2000, rests on a 38-foot pedestal symbolizing the 38 chapters of Aram (Virtue).',
    estimatedVisitHours: 8,
    recommendedDays: 2,
    bestSeason: 'October to March',
    coordinates: { lat: 8.0883, lng: 77.5385 },
    estimatedDailyCostINR: {
      homestay_eco: 2050,
      comfort_hotel: 4100,
      heritage_boutique: 8200,
    },
    entryFeeEstimateINR: 100,
    localCraftOrFood: 'GI-tagged Marthandam Honey, Nagercoil Nendran banana chips, Kanyakumari cloves, and Matti hill bananas.',
    nearestRailhead: 'Kanyakumari Terminus (CAPE)',
    sustainabilityFactors: {
      publicTransitAccess: 'High',
      communityBenefitScore: 8,
      ecoSensitivity: 'Moderate (Heritage Zone)',
      greenTravelTip:
        'Take direct overnight rail service to Kanyakumari Terminus (CAPE) and use electric glass-bridge/ferry shuttles early in the morning.',
    },
    verifiedSources: [
      {
        title: 'Kanyakumari District Official Portal — Tourist Places',
        url: 'https://kanniyakumari.nic.in/tourism/',
        type: 'District Gazetteer',
      },
      {
        title: 'Tamil Nadu Tourism — Kanyakumari',
        url: 'https://www.tamilnadutourism.tn.gov.in/destinations/kanyakumari',
        type: 'Official Tourism Portal',
      },
    ],
    imageUrl: '/assets/destinations/kanyakumari.jpg',
    imageAlt: '133-foot granite Thiruvalluvar Statue standing offshore at Kanyakumari',
    photoAttribution: {
      author: "Darisi sumanth",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0",
      sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Thiruvalluvar_Statue_at_Kanyakumari_02.jpg",
      isAuthenticPhotograph: true,
    },
  },
];
