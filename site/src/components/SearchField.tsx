interface Props {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  large?: boolean;
}

export function SearchField({ label, placeholder, value, onChange, onSubmit, large = false }: Props) {
  return (
    <form
      role="search"
      className={large ? "search-field search-field-large" : "search-field"}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.5 10.5 14 14" />
      </svg>
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </form>
  );
}
