export interface ControlledDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Called when the opening or closing animation has finished. */
  onOpenChangeComplete?: (open: boolean) => void;
}
