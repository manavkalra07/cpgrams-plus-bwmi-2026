import type { GrievanceClassification } from "./routing";

export function classifyGrievance(
  description: string,
): GrievanceClassification {
  const text = description.toLowerCase();

  if (
    text.includes("pension") ||
    text.includes("provident fund") ||
    text.includes("epf") ||
    text.includes("pf") ||
    text.includes("withdrawal")
  ) {
    return {
      category: "Pension and provident fund",
      confidence: 0.95,
    };
  }

  if (
    text.includes("scholarship") ||
    text.includes("college") ||
    text.includes("university") ||
    text.includes("education")
  ) {
    return {
      category: "Education",
      confidence: 0.95,
    };
  }

  if (
    text.includes("road") ||
    text.includes("streetlight") ||
    text.includes("garbage") ||
    text.includes("drain") ||
    text.includes("water") ||
    text.includes("municipal") ||
    text.includes("sewer")
  ) {
    return {
      category: "Municipal services",
      confidence: 0.95,
    };
  }

  return {
    category: "Public Grievance Administration",
    confidence: 0.5,
  };
}
