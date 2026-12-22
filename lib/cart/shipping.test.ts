import { describe, expect, it } from "vitest";
import {
  estimateShipping,
  freeShippingProgress,
  remainingForFreeShipping,
} from "./shipping";
import { SHIPPING } from "@/lib/config";

/**
 * Das Backend vergleicht den BRUTTOBETRAG mit seiner Grenze. Wer `SHIPPING` ändert,
 * ändert auch die Optionen im Backend.
 */
describe("estimateShipping", () => {
  it("charges the shipping rate below the threshold", () => {
    expect(estimateShipping(68.99)).toBe(SHIPPING.rate);
    expect(estimateShipping(0.05)).toBe(SHIPPING.rate);
  });

  it("is free at the threshold exactly, matching the backend", () => {
    expect(estimateShipping(69)).toBe(0);
    expect(estimateShipping(104.6)).toBe(0);
  });

  it("charges nothing for an empty cart", () => {
    expect(estimateShipping(0)).toBe(0);
  });

  it("uses the same numbers the backend module is configured with", () => {
    // Wie in medusa-config.ts: price 4.5, freeShippingThreshold 69.
    expect(SHIPPING.rate).toBe(4.5);
    // «Wir teilen das Paketporto» muss wahr sein.
    expect(SHIPPING.rate).toBeLessThan(SHIPPING.postage);
    expect(SHIPPING.freeThreshold).toBe(69);
  });
});

describe("remainingForFreeShipping", () => {
  it("counts down to the threshold", () => {
    expect(remainingForFreeShipping(68.6)).toBe(0.4);
    expect(remainingForFreeShipping(33.6)).toBe(35.4);
  });

  it("flips to zero at exactly the point where shipping becomes free", () => {
    expect(remainingForFreeShipping(69)).toBe(0);
    expect(estimateShipping(69)).toBe(0);
  });

  it("never goes negative", () => {
    expect(remainingForFreeShipping(250)).toBe(0);
  });
});

describe("freeShippingProgress", () => {
  it("is a 0..1 fraction, clamped at the top", () => {
    expect(freeShippingProgress(0)).toBe(0);
    expect(freeShippingProgress(34.5)).toBeCloseTo(0.5, 10);
    expect(freeShippingProgress(69)).toBe(1);
    expect(freeShippingProgress(500)).toBe(1);
  });
});
