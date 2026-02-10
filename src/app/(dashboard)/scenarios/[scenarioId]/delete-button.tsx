"use client";

import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

interface DeleteScenarioButtonProps {
  deleteAction: () => Promise<void>;
}

export function DeleteScenarioButton({
  deleteAction,
}: DeleteScenarioButtonProps) {
  return (
    <form
      action={async () => {
        if (confirm("Are you sure you want to delete this scenario?")) {
          await deleteAction();
        }
      }}
    >
      <Button type="submit" variant="destructive" size="sm">
        <Trash2 className="mr-2 h-4 w-4" />
        Delete
      </Button>
    </form>
  );
}
