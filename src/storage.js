import { STORAGE_KEY } from "./schema.js";
import { normalizeWorkflowResponse } from "./difyClient.js";

const emptyState = {
  draft: null,
  result: null,
  savedAt: null
};

function getStorage(explicitStorage) {
  return explicitStorage || globalThis.localStorage;
}

function readState(storage) {
  const raw = storage?.getItem(STORAGE_KEY);
  if (!raw) {
    return { ...emptyState };
  }

  try {
    const state = {
      ...emptyState,
      ...JSON.parse(raw)
    };

    return {
      ...state,
      result: hydrateSavedResult(state.result)
    };
  } catch {
    return { ...emptyState };
  }
}

function hasValue(value) {
  if (Array.isArray(value)) {
    return value.length > 0;
  }

  return value != null && value !== "";
}

function chooseSavedOrHydrated(savedValue, hydratedValue) {
  return hasValue(savedValue) ? savedValue : hydratedValue;
}

function hydrateSavedResult(result) {
  if (!result?.raw) {
    return result;
  }

  try {
    const hydrated = normalizeWorkflowResponse(result.raw);
    return {
      ...hydrated,
      ...result,
      overallStatus: chooseSavedOrHydrated(
        result.overallStatus,
        hydrated.overallStatus
      ),
      riskLevel: chooseSavedOrHydrated(result.riskLevel, hydrated.riskLevel),
      status: chooseSavedOrHydrated(result.status, hydrated.status),
      issues: chooseSavedOrHydrated(result.issues, hydrated.issues),
      suggestions: chooseSavedOrHydrated(
        result.suggestions,
        hydrated.suggestions
      ),
      highRiskTerms: chooseSavedOrHydrated(
        result.highRiskTerms,
        hydrated.highRiskTerms
      ),
      finalSuggestion: chooseSavedOrHydrated(
        result.finalSuggestion,
        hydrated.finalSuggestion
      )
    };
  } catch {
    return result;
  }
}

function writeState(nextState, storage) {
  storage?.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...nextState,
      savedAt: new Date().toISOString()
    })
  );
}

export function loadSavedState(explicitStorage) {
  return readState(getStorage(explicitStorage));
}

export function saveDraft(draft, explicitStorage) {
  const storage = getStorage(explicitStorage);
  const state = readState(storage);
  writeState({ ...state, draft }, storage);
}

export function saveResult(result, explicitStorage) {
  const storage = getStorage(explicitStorage);
  const state = readState(storage);
  writeState({ ...state, result }, storage);
}

export function clearSavedState(explicitStorage) {
  getStorage(explicitStorage)?.removeItem(STORAGE_KEY);
}
