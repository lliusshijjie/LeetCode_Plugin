import type { StyleProfile } from "../types";

const CUSTOM_PROFILES_KEY = "customProfiles";
let customProfilesCache: Record<string, StyleProfile> = {};

export async function loadCustomProfiles(): Promise<void> {
  const result = await chrome.storage.local.get(CUSTOM_PROFILES_KEY);
  customProfilesCache = (result[CUSTOM_PROFILES_KEY] as Record<string, StyleProfile>) ?? {};
}

export function getAllProfiles(): StyleProfile[] {
  return [...Object.values(builtInProfiles), ...Object.values(customProfilesCache)];
}

export async function saveCustomProfile(profile: StyleProfile): Promise<void> {
  customProfilesCache[profile.id] = profile;
  await chrome.storage.local.set({ [CUSTOM_PROFILES_KEY]: customProfilesCache });
}

export async function deleteCustomProfile(id: string): Promise<void> {
  delete customProfilesCache[id];
  await chrome.storage.local.set({ [CUSTOM_PROFILES_KEY]: customProfilesCache });
}

export function isBuiltInProfile(id: string): boolean {
  return Object.values(builtInProfiles).some((p) => p.id === id);
}

export const builtInProfiles = {
  competitive: {
    id: "competitive",
    name: "竞赛简洁风",
    language: "cpp",
    naming: {
      preferShortNames: true,
      preferDescriptiveNames: false,
      commonNames: { result: "ans", answer: "ans", res: "ans", ret: "ans", left: "l", right: "r" }
    },
    comments: {
      level: "none",
      removeObviousComments: true
    },
    structure: {
      preferHelperFunctions: false,
      preferLambda: false,
      preferEarlyReturn: true
    },
    formatting: {
      compactBlankLines: true,
      braceStyle: "same-line"
    }
  },
  interviewClear: {
    id: "interview-clear",
    name: "面试清晰风",
    language: "cpp",
    naming: {
      preferShortNames: false,
      preferDescriptiveNames: true,
      commonNames: { ans: "result", res: "result", ret: "result", l: "left", r: "right" }
    },
    comments: {
      level: "light",
      removeObviousComments: true
    },
    structure: {
      preferHelperFunctions: true,
      preferLambda: false,
      preferEarlyReturn: true
    },
    formatting: {
      compactBlankLines: true,
      braceStyle: "same-line"
    }
  },
  engineeringReadable: {
    id: "engineering-readable",
    name: "工程可读风",
    language: "cpp",
    naming: {
      preferShortNames: false,
      preferDescriptiveNames: true,
      commonNames: { ans: "result", res: "result", ret: "result", l: "left", r: "right" }
    },
    comments: {
      level: "medium",
      removeObviousComments: true
    },
    structure: {
      preferHelperFunctions: true,
      preferLambda: false,
      preferEarlyReturn: true
    },
    formatting: {
      compactBlankLines: true,
      braceStyle: "same-line"
    }
  },
  minimalPatch: {
    id: "minimal-patch",
    name: "最小改动风",
    language: "cpp",
    naming: {
      preferShortNames: false,
      preferDescriptiveNames: false,
      commonNames: {}
    },
    comments: {
      level: "light",
      removeObviousComments: true
    },
    structure: {
      preferHelperFunctions: false,
      preferLambda: false,
      preferEarlyReturn: false
    },
    formatting: {
      compactBlankLines: true,
      braceStyle: "same-line"
    }
  },
  learningCommented: {
    id: "learning-commented",
    name: "学习注释风",
    language: "cpp",
    naming: {
      preferShortNames: false,
      preferDescriptiveNames: true,
      commonNames: { ans: "result", res: "result", ret: "result", l: "left", r: "right" }
    },
    comments: {
      level: "detailed",
      removeObviousComments: false
    },
    structure: {
      preferHelperFunctions: true,
      preferLambda: false,
      preferEarlyReturn: true
    },
    formatting: {
      compactBlankLines: true,
      braceStyle: "same-line"
    }
  }
} satisfies Record<string, StyleProfile>;

export function getDefaultProfile(): StyleProfile {
  return builtInProfiles.competitive;
}

export function getProfileById(id: string | undefined): StyleProfile {
  if (!id) return getDefaultProfile();
  return Object.values(builtInProfiles).find((p) => p.id === id) ?? customProfilesCache[id] ?? getDefaultProfile();
}
