
import { describe, expect, test } from "vitest";

import {
  getNextReviewDate,
  isReviewDue,
} from "./review-schedule";

import type { VerbMastery } from "./verb-mastery";
import { getMasteryProgress, registerVerbReview } from "./verb-mastery";
import { selectSmartReview } from "./smart-review";

function createMastery(
  dates: string[] = [],
  needsReinforcement = false
): VerbMastery {
  return {
    studentId: "student-001",
    verbId: "drive",
    successfulReviewDates: dates,
    needsReinforcement,
  };
}

describe("Calendario de repasos de verbos", () => {
  const fiveSuccesses = [
    "2026-10-02", "2026-10-05", "2026-10-12", "2026-10-26", "2026-11-25",
  ];

  test("Mantiene 30 días desde el último acierto con cinco sesiones y refuerzo pendiente", () => {
    const mastery = createMastery(fiveSuccesses, true);
    const original = { ...mastery, successfulReviewDates: [...mastery.successfulReviewDates] };

    expect(getNextReviewDate(mastery, "2026-10-01")).toBe("2026-12-25");
    expect(getNextReviewDate(mastery, "2026-10-01")).toBe("2026-12-25");
    expect(mastery).toEqual(original);
    expect(getMasteryProgress(mastery)).toBe(5);
    expect(isReviewDue(mastery, "2026-10-01", "2026-12-24")).toBe(false);
    expect(isReviewDue(mastery, "2026-10-01", "2026-12-25")).toBe(true);
    expect(isReviewDue(mastery, "2026-10-01", "2026-12-26")).toBe(true);
  });

  test("El refuerzo puede seleccionarse antes del próximo repaso espaciado", () => {
    const mastery = createMastery(fiveSuccesses, true);
    expect(isReviewDue(mastery, "2026-10-01", "2026-11-26")).toBe(false);
    expect(selectSmartReview([mastery])).toEqual([mastery]);
  });

  test("Deja de programar cuando un acierto resuelve el refuerzo", () => {
    const mastery = createMastery(fiveSuccesses, true);
    const resolved = registerVerbReview(mastery, "2026-11-25", true);
    expect(resolved.successfulReviewDates).toEqual(fiveSuccesses);
    expect(getMasteryProgress(resolved)).toBe(5);
    expect(getNextReviewDate(resolved, "2026-10-01")).toBeNull();
    expect(isReviewDue(resolved, "2026-10-01", "2027-12-25")).toBe(false);
    expect(selectSmartReview([resolved])).toEqual([]);
  });

  test("Las fechas duplicadas y desordenadas no alteran el intervalo ni el historial", () => {
    const mastery = createMastery([
      fiveSuccesses[4], fiveSuccesses[0], fiveSuccesses[2],
      fiveSuccesses[1], fiveSuccesses[3], fiveSuccesses[4],
    ], true);
    const original = [...mastery.successfulReviewDates];
    expect(getNextReviewDate(mastery, "2026-10-01")).toBe("2026-12-25");
    expect(getMasteryProgress(mastery)).toBe(5);
    expect(mastery.successfulReviewDates).toEqual(original);
  });

  test("Rechaza una última fecha correcta inválida en el caso límite", () => {
    const mastery = createMastery([...fiveSuccesses.slice(0, 4), "2026-11-31"], true);
    expect(() => getNextReviewDate(mastery, "2026-10-01")).toThrow();
  });

  test("Conserva los intervalos de 14 y 30 días antes de completar el dominio", () => {
    expect(getNextReviewDate(createMastery(fiveSuccesses.slice(0, 3)), "2026-10-01"))
      .toBe("2026-10-26");
    expect(getNextReviewDate(createMastery(fiveSuccesses.slice(0, 4)), "2026-10-01"))
      .toBe("2026-11-25");
  });

  test("Programa el primer repaso un día después", () => {
    const mastery = createMastery();

    expect(
      getNextReviewDate(mastery, "2026-10-01")
    ).toBe("2026-10-02");
  });

  test("Programa el segundo repaso tres días después del primero", () => {
    const mastery = createMastery(["2026-10-02"]);

    expect(
      getNextReviewDate(mastery, "2026-10-01")
    ).toBe("2026-10-05");
  });

  test("Programa el tercer repaso siete días después del segundo", () => {
    const mastery = createMastery([
      "2026-10-02",
      "2026-10-05",
    ]);

    expect(
      getNextReviewDate(mastery, "2026-10-01")
    ).toBe("2026-10-12");
  });

  test("No considera pendiente un repaso antes de su fecha", () => {
    const mastery = createMastery();

    expect(
      isReviewDue(mastery, "2026-10-01", "2026-10-01")
    ).toBe(false);
  });

  test("Detecta un repaso cuando llega su fecha", () => {
    const mastery = createMastery();

    expect(
      isReviewDue(mastery, "2026-10-01", "2026-10-02")
    ).toBe(true);
  });

  test("Detecta repasos atrasados", () => {
    const mastery = createMastery();

    expect(
      isReviewDue(mastery, "2026-10-01", "2026-10-10")
    ).toBe(true);
  });

  test("No programa repasos para un verbo dominado", () => {
    const mastery = createMastery([
      "2026-10-02",
      "2026-10-05",
      "2026-10-12",
      "2026-10-26",
      "2026-11-25",
    ]);

    expect(
      getNextReviewDate(mastery, "2026-10-01")
    ).toBeNull();
  });

  test("Rechaza fechas de aprendizaje inválidas", () => {
    const mastery = createMastery();

    expect(() =>
      getNextReviewDate(mastery, "2026-02-30")
    ).toThrow();
  });
});
