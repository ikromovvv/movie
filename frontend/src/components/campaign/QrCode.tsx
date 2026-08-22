import { useMemo } from "react";

import { generateQrMatrix } from "../../utils/qrcode";

interface Props {
  value: string;
  size?: number;
}

export default function QrCode({ value, size = 160 }: Props) {
  const matrix = useMemo(() => {
    try {
      return generateQrMatrix(value);
    } catch {
      return null;
    }
  }, [value]);

  if (!matrix) return null;
  const n = matrix.length;
  const cell = size / n;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rounded-lg bg-white p-2">
      {matrix.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c * cell} y={r * cell} width={cell} height={cell} fill="#09090B" /> : null
        )
      )}
    </svg>
  );
}
