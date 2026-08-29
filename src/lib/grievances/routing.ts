export type AuthorityRoute = {
  category: string;
  authority: string;
  authorityId: string;
  reason: string;
  confidence: number;
};

export type GrievanceClassification = {
  category: string;
  confidence: number;
};


type RouteRule = {
  keywords: string[];
  route: AuthorityRoute;
};

const routes: RouteRule[] = [
  {
    keywords: [
      "pension",
      "pf",
      "provident fund",
      "epf",
      "withdrawal",
      "retirement",
      "epfo",
    ],
    route: {
      category: "Pension and provident fund",
      authority: "Employees Provident Fund Organisation",
      authorityId: "07c40ca3-3d24-4079-9ebf-714f620c8932",
      reason: "The grievance concerns pension or provident fund services.",
      confidence: 0.95,
    },
  },

  {
    keywords: [
      "scholarship",
      "college",
      "university",
      "education",
      "school",
      "student",
      "degree",
      "exam",
    ],
    route: {
      category: "Education",
      authority: "Department of Higher Education",
      authorityId: "3fd57ca7-d1cd-4741-bc57-c4ec96612bd7",
      reason: "The grievance concerns an education-related service.",
      confidence: 0.93,
    },
  },

  {
    keywords: [
      "road",
      "street",
      "streetlight",
      "garbage",
      "drain",
      "water",
      "municipal",
      "sewer",
      "sanitation",
      "waste",
    ],
    route: {
      category: "Municipal services",
      authority: "Municipal Corporation / Municipality",
      authorityId: "521b6715-30bb-405e-b937-c2be8e38adcc",
      reason: "The grievance concerns a municipal or civic service.",
      confidence: 0.93,
    },
  },
];

const fallbackRoute: AuthorityRoute = {
  category: "Public Grievance Administration",
  authority: "Department of Administrative Reforms and Public Grievances",
  authorityId: "7fea2aba-77f3-494a-8d47-fc2a140c4232",
  reason:
    "The grievance could not be confidently matched to a specific service category.",
  confidence: 0.5,
};

const knownRoutes: AuthorityRoute[] = [
  ...routes.map(({ route }) => route),
  fallbackRoute,
];

// Allowlist lookup used to validate a client-selected authority before it is
// stored. Only IDs present in the routing rules (plus the fallback) are valid.
export function getAuthorityById(authorityId: string): AuthorityRoute | null {
  return knownRoutes.find((route) => route.authorityId === authorityId) ?? null;
}

export function routeGrievance(description: string): AuthorityRoute {
  return getRouteRecommendations(description)[0];
}

export function getRouteRecommendations(description: string): AuthorityRoute[] {
  const normalizedDescription = description
    .toLowerCase()
    .replace(/[^\w\s]/g, " ");

  const matches = routes
    .map(({ keywords, route }) => ({
      route,
      score: keywords.filter((keyword) =>
        normalizedDescription.includes(keyword.toLowerCase()),
      ).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((left, right) =>
      right.score - left.score ||
      right.route.confidence - left.route.confidence,
    )
    .map(({ route }) => route);

  // Return up to three ranked matches so the citizen can choose between
  // reasonable alternatives; with no keyword match, use the fallback route.
  return matches.length > 0 ? matches.slice(0, 3) : [fallbackRoute];
}