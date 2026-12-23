import type { CarAssetDescriptor } from './types';
import { FerrariSF24Asset } from './ferrari-sf24/FerrariSF24';

/**
 * Reusable Multi-Car Collection Registry.
 * Car 01: Ferrari SF-24 (2024)
 * Future cars register independently here without sharing Ferrari geometry.
 */
export const CAR_COLLECTION: CarAssetDescriptor[] = [FerrariSF24Asset];

export function getCarById(id: string): CarAssetDescriptor | undefined {
  return CAR_COLLECTION.find((c) => c.id === id);
}
