"use client";

import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";

interface DeleteAgentButtonProps {
  deleteAction: () => Promise<void>;
}

export function DeleteAgentButton({ deleteAction }: DeleteAgentButtonProps) {
  return (
    <form
      action={async () => {
        if (confirm("Are you sure you want to delete this agent?")) {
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
