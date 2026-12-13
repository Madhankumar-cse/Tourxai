/**
 * Clean Architecture Facade — re-exports all independently testable domain services.
 * Keeps 100% backwards compatibility for existing imports while adhering to Clean Architecture.
 */

export * from '../domain/route-calculator';
export * from '../domain/tourism-balancer';
export * from '../domain/budget-optimizer';
export * from '../domain/sustainability';
export * from '../domain/trip-planner';
