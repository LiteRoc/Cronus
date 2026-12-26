import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { beforeEach, expect, test, vi } from "vitest";
import { useAssetForm } from "./useAssetForm";

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock("@/services/apiClient", () => ({ default: api }));
vi.mock("@/services", async () => import("@/services/assetAPI"));
vi.mock("@/utils/toastUtils", () => ({ showSuccess: vi.fn(), showError: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  api.put.mockResolvedValue({ data: {} });
});

async function form(extra = {}, editor = false) {
  const cache = new Map();
  api.get.mockImplementation(async (path: string) => ({
    data: path.endsWith("/lifecycle") ? {} : {
      _id: "pump", locationNote: "A", notes: "", attributes: { provider: "Team" },
      maintenanceSchedule: { frequency: "Monthly", procedure: { _id: "pm" } }, ...extra,
    },
  }));
  const hook = renderHook(grant => useAssetForm("pump", grant), {
    initialProps: editor,
    wrapper: ({ children }) => <SWRConfig value={{ provider: () => cache }}>{children}</SWRConfig>,
  });
  await waitFor(() => expect(hook.result.current.asset?._id).toBe("pump"));
  return hook;
}

test.each([false, true])("location save omits hidden and unchanged fields, viewer=%s", async viewer => {
  const { result } = await form(viewer ? { purchaseCost: 400, documents: ["private.pdf"] } : {});
  act(() => {
    result.current.updateField("locationNote", "B");
    result.current.handleChange("purchaseCost", 0);
    result.current.updateField("attributes", {});
  });
  await act(async () => { expect(await result.current.saveAsset()).toBe(true); });
  expect(api.put).toHaveBeenCalledWith("/assets/pump", { locationNote: "B" });
});

test("schedule keeps existing procedure and batches changes without sending reverted fields", async () => {
  const { result } = await form();
  act(() => {
    result.current.updateField("locationNote", "B");
    result.current.updateField("locationNote", "A");
    result.current.updateField("maintenanceSchedule.frequency", "Quarterly");
    result.current.updateField("maintenanceSchedule.intervalMonths", 3);
  });
  await act(async () => { await result.current.saveAsset(); });
  expect(api.put).toHaveBeenCalledWith("/assets/pump", {
    maintenanceSchedule: { frequency: "Quarterly", intervalMonths: 3, procedure: "pm" },
  });
});

test("a new schedule can start from null", async () => {
  const { result } = await form({ maintenanceSchedule: null });
  act(() => result.current.updateField("maintenanceSchedule.frequency", "Monthly"));
  await act(async () => { await result.current.saveAsset(); });
  expect(api.put).toHaveBeenCalledWith("/assets/pump", { maintenanceSchedule: { frequency: "Monthly" } });
});

test("editor changes only the requested amount and revocation discards stale edits", async () => {
  const { result, rerender } = await form({ purchaseCost: 100 }, true);
  act(() => result.current.handleChange("purchaseCost", 200));
  await act(async () => { await result.current.saveAsset(); });
  expect(api.put).toHaveBeenCalledWith("/assets/pump", { purchaseCost: 200 });
  act(() => result.current.handleChange("purchaseCost", 300));
  rerender(false);
  await act(async () => { await result.current.saveAsset(); });
  rerender(true);
  await act(async () => { await result.current.saveAsset(); });
  expect(api.put).toHaveBeenCalledTimes(1);
});
