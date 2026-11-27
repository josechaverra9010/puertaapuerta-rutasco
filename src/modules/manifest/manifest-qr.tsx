type Props = {
  url: string;
  size?: number;
  className?: string;
};

/** QR sin dependencias npm (imagen generada al vuelo). */
export function ManifestQr({ url, size = 180, className }: Props) {
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=8&data=${encodeURIComponent(url)}`;
  return (
    <img
      src={src}
      width={size}
      height={size}
      alt="Código QR del manifiesto"
      className={className ?? "rounded-lg border border-border bg-white"}
      loading="lazy"
    />
  );
}
