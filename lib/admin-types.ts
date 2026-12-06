import type { Localized } from "./content";

export type FormState = {
  message?: string;
  ok?: boolean;
  saved?: number;
  errors?: Record<string, string>;
};
export type Option = { value: string; label: string };
export type Field = {
  name: string;
  label: string;
  type?:
    | "text"
    | "email"
    | "url"
    | "number"
    | "month"
    | "textarea"
    | "select"
    | "check"
    | "many"
    | "gallery"
    | "links"
    | "localized"
    | "localized-long";
  options?: Option[];
  note?: string;
  required?: boolean;
};
export type EditSection = { title: string; fields: Field[] };
export type LinkValue = { kind: string; label: Localized; url: string };
export type EditorValue =
  string | number | boolean | string[] | LinkValue[] | Localized;
