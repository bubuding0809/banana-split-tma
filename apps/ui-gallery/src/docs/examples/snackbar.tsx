import { Button } from "@repo/ui/components/button";
import { SnackbarProvider, useSnackbar } from "@repo/ui/components/snackbar";

function DeleteButton() {
  const { show } = useSnackbar();
  return (
    <Button
      onClick={() =>
        show({
          title: "Expense deleted",
          description: "Ramen dinner, $98.00",
          action: { label: "Undo", onClick: () => {} },
        })
      }
    >
      Delete
    </Button>
  );
}

// Put the provider around your whole app, once.
export default function Example() {
  return (
    <SnackbarProvider>
      <div className="grid p-4">
        <DeleteButton />
      </div>
    </SnackbarProvider>
  );
}
