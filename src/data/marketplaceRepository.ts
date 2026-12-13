import { TAMIL_NADU_DESTINATIONS } from '../data/destinations';
import { VERIFIED_OFFICIAL_ARTISAN_LISTINGS } from './artisanListings';
import { sanitizeMarketplaceText } from '../domain/local-marketplace';
import {
  LocalBusinessListing,
  MarketplaceCategory,
  MarketplaceDiscoverResponse,
  MarketplaceGroup,
} from '../types/tourism';

const SAVED_LISTINGS_KEY = 'tourx_saved_marketplace_listings_v1';
const OSM_BIZ_CACHE_PREFIX = 'tourx_osm_marketplace_cache_v1_';
const COMMUNITY_TIPS_KEY = 'tourx_unverified_community_tips_v1';

export class MarketplaceRepository {
  getVerifiedOfficialListings(): LocalBusinessListing[] {
    return VERIFIED_OFFICIAL_ARTISAN_LISTINGS;
  }

  loadSavedListings(): LocalBusinessListing[] {
    try {
      const raw = localStorage.getItem(SAVED_LISTINGS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter(
            (item) =>
              item &&
              typeof item.id === 'string' &&
              typeof item.name === 'string' &&
              item.coordinates &&
              Number.isFinite(item.coordinates.lat) &&
              Number.isFinite(item.coordinates.lng)
          )
        : [];
    } catch {
      return [];
    }
  }

  toggleSavedListing(listing: LocalBusinessListing): LocalBusinessListing[] {
    const existing = this.loadSavedListings();
    const exists = existing.some((item) => item.id === listing.id);
    const updated = exists
      ? existing.filter((item) => item.id !== listing.id)
      : [listing, ...existing].slice(0, 60);
    try {
      localStorage.setItem(SAVED_LISTINGS_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota issue
    }
    return updated;
  }

  saveOsmCacheForHub(
    destinationId: string,
    payload: MarketplaceDiscoverResponse
  ): void {
    try {
      localStorage.setItem(
        `${OSM_BIZ_CACHE_PREFIX}${destinationId}`,
        JSON.stringify(payload)
      );
    } catch {
      // ignore storage quota issue
    }
  }

  loadOsmCacheForHub(destinationId: string): MarketplaceDiscoverResponse | null {
    try {
      const raw = localStorage.getItem(`${OSM_BIZ_CACHE_PREFIX}${destinationId}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as MarketplaceDiscoverResponse;
      if (!parsed || !Array.isArray(parsed.osmListings)) return null;
      const validOsmListings = parsed.osmListings.filter(
        (item) =>
          item &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          item.coordinates &&
          Number.isFinite(item.coordinates.lat) &&
          Number.isFinite(item.coordinates.lng)
      );
      return {
        ...parsed,
        osmListings: validOsmListings,
        status: 'cached_offline',
        isCached: true,
      };
    } catch {
      return null;
    }
  }

  loadCommunitySubmissions(): LocalBusinessListing[] {
    try {
      const raw = localStorage.getItem(COMMUNITY_TIPS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed
            .filter(
              (item) =>
                item &&
                typeof item.id === 'string' &&
                typeof item.name === 'string' &&
                item.coordinates &&
                Number.isFinite(item.coordinates.lat) &&
                Number.isFinite(item.coordinates.lng)
            )
            .map((item) => ({
              ...item,
              verificationStatus: 'unverified_community' as const,
              verificationLabel: 'Unverified Community Tip (Pending Field Audit)',
            }))
        : [];
    } catch {
      return [];
    }
  }

  addCommunitySubmission(input: {
    name: string;
    group: MarketplaceGroup;
    category: MarketplaceCategory;
    destinationId: string;
    specialtyNote: string;
    description: string;
    openingHours?: string;
  }): LocalBusinessListing[] {
    const dest =
      TAMIL_NADU_DESTINATIONS.find((d) => d.id === input.destinationId) ||
      TAMIL_NADU_DESTINATIONS[0];

    const cleanName = sanitizeMarketplaceText(input.name, 90);
    const cleanDesc = sanitizeMarketplaceText(input.description, 260);
    const cleanSpec = sanitizeMarketplaceText(input.specialtyNote, 80);
    if (!cleanName || !cleanDesc) {
      return this.loadCommunitySubmissions();
    }

    const entry: LocalBusinessListing = {
      id: `community-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      group: input.group,
      category: input.category,
      district: dest.district,
      destinationId: dest.id,
      coordinates: {
        lat: Number(dest.coordinates.lat.toFixed(4)),
        lng: Number(dest.coordinates.lng.toFixed(4)),
      },
      description: cleanDesc,
      specialties: cleanSpec ? [cleanSpec] : ['Traveler Community Submission'],
      imageUrl: dest.imageUrl,
      imageAlt: `${cleanName} (${dest.name} region)`,
      photoAttribution: dest.photoAttribution,
      openingHours: input.openingHours
        ? sanitizeMarketplaceText(input.openingHours, 60)
        : undefined,
      verificationStatus: 'unverified_community',
      verificationLabel: 'Unverified Community Tip (Stored Locally — Pending Audit)',
      sourceName: 'Local Device Traveler Note (Unverified)',
      lastUpdatedIso: new Date().toISOString(),
    };

    const updated = [entry, ...this.loadCommunitySubmissions()].slice(0, 25);
    try {
      localStorage.setItem(COMMUNITY_TIPS_KEY, JSON.stringify(updated));
    } catch {
      // ignore quota issue
    }
    return updated;
  }

  deleteCommunitySubmission(id: string): LocalBusinessListing[] {
    const updated = this.loadCommunitySubmissions().filter((item) => item.id !== id);
    try {
      localStorage.setItem(COMMUNITY_TIPS_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    return updated;
  }
}

export const marketplaceRepository = new MarketplaceRepository();
