import { useEffect, useState } from 'react';

export function Thumbnail({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return <img src={url} alt="" loading="lazy" className="h-full w-full rounded-lg object-contain" />;
}
