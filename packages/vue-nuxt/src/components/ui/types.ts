export interface JstSelectMenuOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  badge?: string;
  /** Tooltip on the option, such as why it carries a badge. */
  title?: string;
  tone?: "warning";
}
