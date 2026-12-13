import { TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import { STAY_TIER_METADATA } from './route-calculator';
import {
  LocalBusinessListing,
  LocalEconomyReport,
  LocalEconomySpendingInput,
  MarketplaceCategory,
  MarketplaceGroup,
} from '../types/tourism';
import { computeStraightLineDistanceKm } from './safety-intelligence';

export interface OverpassMarketplaceElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/**
 * Sanitizes freeform text by stripping HTML/script fragments and collapsing whitespace.
 */
export function sanitizeMarketplaceText(input: string, maxLen = 280): string {
  return input
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Validates external links so only explicit http/https URLs are ever rendered as clickable anchors.
 */
export function sanitizeExternalUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (/^https?:\/\/[a-z0-9.-]+/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

/**
 * Maps an OpenStreetMap element (craft, shop, restaurant, guest_house, cultural experience)
 * into a strictly truthful LocalBusinessListing. Never fabricates contacts, ratings, or descriptions.
 */
export function parseOverpassBusinessElements(
  elements: OverpassMarketplaceElement[],
  verifiedAtIso: string,
  nearestDestinationId?: string,
  defaultDistrict = 'Tamil Nadu'
): LocalBusinessListing[] {
  const seen = new Set<string>();
  const results: LocalBusinessListing[] = [];

  const matchedDest =
    TAMIL_NADU_DESTINATIONS.find((d) => d.id === nearestDestinationId) ||
    TAMIL_NADU_DESTINATIONS[0];

  for (const el of elements) {
    const tags = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      continue;
    }

    const rawName = sanitizeMarketplaceText(
      tags.name || tags['name:en'] || tags.brand || '',
      100
    );
    if (!rawName) continue;

    const osmId = `osm-biz-${el.type}-${el.id}`;
    if (seen.has(osmId)) continue;
    seen.add(osmId);

    const craft = (tags.craft || '').toLowerCase();
    const shop = (tags.shop || '').toLowerCase();
    const amenity = (tags.amenity || '').toLowerCase();
    const tourism = (tags.tourism || '').toLowerCase();
    const cuisine = (tags.cuisine || '').toLowerCase();

    let group: MarketplaceGroup | null = null;
    let category: MarketplaceCategory | null = null;
    const specialties: string[] = [];

    if (
      craft ||
      ['craft', 'handicraft', 'fabric', 'silk', 'pottery', 'art', 'musical_instrument', 'florist'].includes(
        shop
      )
    ) {
      group = 'artisan';
      if (craft.includes('potter') || shop === 'pottery' || craft.includes('ceramic')) {
        category = 'pottery_crafts';
      } else if (shop === 'silk' || craft.includes('weav') || shop === 'fabric') {
        category = 'silk_weaving';
      } else if (shop === 'florist') {
        category = 'textile_jasmine';
      } else if (shop === 'art' || craft.includes('paint')) {
        category = 'artisan_paintings';
      } else {
        category = 'chettinad_handicrafts';
      }
      if (craft) specialties.push(`Craft: ${craft.replace(/_/g, ' ')}`);
      if (shop) specialties.push(`Shop: ${shop.replace(/_/g, ' ')}`);
    } else if (
      ['restaurant', 'cafe'].includes(amenity) ||
      ['tea', 'coffee', 'spices', 'confectionery'].includes(shop)
    ) {
      group = 'food';
      category = 'regional_food';
      if (cuisine) {
        specialties.push(
          ...cuisine
            .split(';')
            .map((s) => s.trim().replace(/_/g, ' '))
            .filter(Boolean)
            .slice(0, 3)
        );
      } else if (shop) {
        specialties.push(`Specialty: ${shop.replace(/_/g, ' ')}`);
      } else {
        specialties.push(amenity === 'cafe' ? 'Tea / Filter Coffee Cafe' : 'Local Eatery');
      }
    } else if (['guest_house', 'hostel', 'chalet', 'camp_site'].includes(tourism)) {
      group = 'homestay';
      category = 'homestay';
      specialties.push(`Verified OSM ${tourism.replace(/_/g, ' ')}`);
    } else if (['museum', 'gallery', 'attraction'].includes(tourism)) {
      group = 'experience';
      category = 'cultural_experience';
      specialties.push(`Cultural Site (${tourism.replace(/_/g, ' ')})`);
    }

    if (!group || !category) continue;

    const addrParts = [
      tags['addr:housenumber'],
      tags['addr:street'],
      tags['addr:suburb'] || tags['addr:neighbourhood'],
      tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
      tags['addr:district'],
      tags['addr:postcode'],
    ].filter((part): part is string => Boolean(part && part.trim()));

    const fullAddress =
      tags['addr:full']?.trim() ||
      (addrParts.length > 0 ? addrParts.join(', ') : undefined);

    const rawPhone = (
      tags.phone ||
      tags['contact:phone'] ||
      tags['contact:mobile'] ||
      ''
    ).trim();

    const website = sanitizeExternalUrl(tags.website || tags['contact:website']);
    const districtName =
      tags['addr:district']?.trim() ||
      tags['addr:city']?.trim() ||
      matchedDest?.district ||
      defaultDistrict;

    const descriptionParts: string[] = [];
    if (tags.description?.trim()) {
      descriptionParts.push(sanitizeMarketplaceText(tags.description, 240));
    } else {
      descriptionParts.push(
        `Live OpenStreetMap ${group} entry near ${matchedDest?.name || districtName}. Metadata sourced directly from contributor tags without synthetic embellishments.`
      );
    }

    results.push({
      id: osmId,
      name: rawName,
      group,
      category,
      district: districtName,
      destinationId: matchedDest?.id,
      coordinates: { lat, lng },
      description: descriptionParts.join(' '),
      specialties: specialties.length > 0 ? specialties : [group],
      imageUrl: matchedDest?.imageUrl || '/assets/destinations/thanjavur.jpg',
      imageAlt: `${rawName} near ${matchedDest?.name || districtName}`,
      photoAttribution: matchedDest?.photoAttribution,
      address: fullAddress,
      contactPhone: rawPhone || undefined,
      websiteUrl: website,
      openingHours: tags.opening_hours?.trim() || undefined,
      verificationStatus: 'verified_osm_live',
      verificationLabel: 'Verified Live OpenStreetMap Entry',
      sourceName: 'OpenStreetMap (Overpass API)',
      sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      lastUpdatedIso: verifiedAtIso,
    });
  }

  return results;
}

export function attachBusinessDistances(
  listings: LocalBusinessListing[],
  referenceCoord: { lat: number; lng: number } | null
): LocalBusinessListing[] {
  if (!referenceCoord) {
    return listings.map((l) => ({ ...l, distanceKm: undefined }));
  }
  return listings.map((l) => ({
    ...l,
    distanceKm: computeStraightLineDistanceKm(
      referenceCoord.lat,
      referenceCoord.lng,
      l.coordinates.lat,
      l.coordinates.lng
    ),
  }));
}

export interface MarketplaceFilterState {
  query: string;
  group: 'all' | MarketplaceGroup | 'gi_tagged';
  subCategory: 'all' | MarketplaceCategory;
  destinationId: string; // 'all' or specific hub id
  includeUnverified: boolean;
}

export function filterMarketplaceListings(
  listings: LocalBusinessListing[],
  filter: MarketplaceFilterState
): LocalBusinessListing[] {
  const q = filter.query.trim().toLowerCase();

  return listings.filter((item) => {
    if (!filter.includeUnverified && item.verificationStatus === 'unverified_community') {
      return false;
    }

    if (filter.group === 'gi_tagged') {
      if (!item.giRegistrationTag) return false;
    } else if (filter.group !== 'all' && item.group !== filter.group) {
      return false;
    }

    if (filter.subCategory !== 'all' && item.category !== filter.subCategory) {
      return false;
    }

    if (
      filter.destinationId !== 'all' &&
      item.destinationId &&
      item.destinationId !== filter.destinationId
    ) {
      return false;
    }

    if (q) {
      const haystack = [
        item.name,
        item.tamilName || '',
        item.district,
        item.description,
        item.giRegistrationTag || '',
        ...item.specialties,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Computes strictly transparent Local Economy Intelligence metrics from live repository counts
 * and explicit user/itinerary spending parameters. Never fabricates merchant revenue figures.
 */
export function computeLocalEconomyReport(params: {
  officialListings: LocalBusinessListing[];
  osmListings: LocalBusinessListing[];
  communityListings: LocalBusinessListing[];
  spendingInput?: LocalEconomySpendingInput | null;
}): LocalEconomyReport {
  const { officialListings, osmListings, communityListings, spendingInput } = params;

  const verifiedAll = [...officialListings, ...osmListings];
  const verifiedOfficialCount = officialListings.length;
  const verifiedOsmLiveCount = osmListings.length;
  const totalVerifiedCount = verifiedAll.length;
  const unverifiedCount = communityListings.length;

  const artisanCount = verifiedAll.filter((i) => i.group === 'artisan').length;
  const foodCount = verifiedAll.filter((i) => i.group === 'food').length;
  const homestayCount = verifiedAll.filter((i) => i.group === 'homestay').length;
  const experienceCount = verifiedAll.filter((i) => i.group === 'experience').length;
  const giTaggedCount = verifiedAll.filter((i) => Boolean(i.giRegistrationTag)).length;

  let estimatedContribution: LocalEconomyReport['estimatedContribution'] = null;
  if (
    spendingInput &&
    Number.isFinite(spendingInput.dailyPerPersonINR) &&
    spendingInput.dailyPerPersonINR > 0 &&
    spendingInput.travelersCount > 0 &&
    spendingInput.durationDays > 0
  ) {
    const stayMeta = STAY_TIER_METADATA[spendingInput.stayTier];
    const grossTripSpendINR = Math.round(
      spendingInput.dailyPerPersonINR *
        spendingInput.travelersCount *
        spendingInput.durationDays
    );
    const retainedLocalEconomyINR = Math.round(
      grossTripSpendINR * stayMeta.localRetentionMultiplier
    );
    const artisanPct = Math.max(
      0,
      Math.min(100, spendingInput.artisanSpendSharePercent)
    );
    const estimatedArtisanAndFoodINR = Math.round(
      retainedLocalEconomyINR * (artisanPct / 100)
    );

    estimatedContribution = {
      grossTripSpendINR,
      retainedLocalEconomyINR,
      estimatedArtisanAndFoodINR,
      stayRetentionMultiplier: stayMeta.localRetentionMultiplier,
      stayTierLabel: stayMeta.shortLabel,
      methodologyNote: `Computed transparently from your active trip inputs (₹${spendingInput.dailyPerPersonINR.toLocaleString(
        'en-IN'
      )}/day × ${spendingInput.travelersCount} travelers × ${spendingInput.durationDays} days = ₹${grossTripSpendINR.toLocaleString(
        'en-IN'
      )}) multiplied by TourX AI's documented ${stayMeta.shortLabel} local retention coefficient (${stayMeta.localRetentionMultiplier}), allocating ${artisanPct}% directly to regional food & artisan guilds. This is an educational planning estimate—never live merchant sales telemetry.`,
    };
  }

  return {
    verifiedOfficialCount,
    verifiedOsmLiveCount,
    totalVerifiedCount,
    unverifiedCount,
    artisanCount,
    foodCount,
    homestayCount,
    experienceCount,
    giTaggedCount,
    estimatedContribution,
  };
}
