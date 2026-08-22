interface AvatarProps {
  name: string;
  src?: string;
  size?: "sm" | "md" | "lg";
  online?: boolean;
  showStatus?: boolean;
}

const sizeMap = {
  sm: "w-8 h-8 text-xs",
  md: "w-10 h-10 text-sm",
  lg: "w-16 h-16 text-xl",
};

const dotSizeMap = {
  sm: "w-2 h-2",
  md: "w-2.5 h-2.5",
  lg: "w-3.5 h-3.5",
};

export function Avatar({ name, src, size = "md", online, showStatus = false }: AvatarProps) {
  const initial = name?.[0]?.toUpperCase() || "?";
  return (
    <div className="relative shrink-0">
      {src ? (
        <img
          src={src}
          alt={name}
          className={`${sizeMap[size]} rounded-full object-cover border border-border`}
        />
      ) : (
        <div
          className={`${sizeMap[size]} rounded-full bg-accent-soft border border-accent/30 text-accent flex items-center justify-center font-semibold`}
        >
          {initial}
        </div>
      )}
      {showStatus && (
        <span
          className={`absolute bottom-0 right-0 ${dotSizeMap[size]} rounded-full border-2 border-bg ${
            online ? "bg-accent" : "bg-muted"
          }`}
        />
      )}
    </div>
  );
}
