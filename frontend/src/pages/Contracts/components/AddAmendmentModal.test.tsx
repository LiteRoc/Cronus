import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { Asset } from "@/types";
import AddAmendmentModal from "./AddAmendmentModal";

test.each([0, 250, -250])("submits a signed removal for %i", async amount => {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  render(<AddAmendmentModal open assets={[{ _id:"unit", ctrlNumber:"A1" } as Asset]}
    onClose={() => {}} onSubmit={onSubmit} />);
  fireEvent.change(screen.getByRole("combobox"), { target:{ value:"remove" } });
  fireEvent.click(screen.getByRole("checkbox"));
  expect(screen.getByText(/coverage only/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole("spinbutton"), { target:{ value:String(amount) } });
  fireEvent.click(screen.getByText("Save Amendment"));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
    changeType:"remove", items:[expect.objectContaining({ assetId:"unit", deltaValue:-Math.abs(amount) })]
  })));
});
