export type Facing = 'user' | 'environment';

export function cameraError(error: unknown) {
  const name = error instanceof Error ? error.name : '';
  switch (name) {
    case 'SecurityError':
    case 'NotAllowedError': return 'Camera access is blocked. Allow camera access in your site settings, then retry.';
    case 'NotFoundError': return 'No camera was found. Connect a camera or use Gallery.';
    case 'NotReadableError': return 'Camera unavailable. Close other apps using it and retry.';
    case 'OverconstrainedError': return 'This camera is unavailable. Try another camera.';
    default: return 'Could not start the camera. Retry or use Gallery.';
  }
}

export function constraints(facing: Facing, deviceId?: string): MediaStreamConstraints {
  return {
    audio: false,
    video: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: facing } }),
      width: { ideal: 3840 }, height: { ideal: 2160 },
    },
  };
}

export function stopStream(stream?: MediaStream) {
  stream?.getTracks().forEach(track => track.stop());
}

export async function capture(video: HTMLVideoElement): Promise<Blob> {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    throw new Error('Wait for the camera to start.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This device cannot capture the frame.');
  context.drawImage(video, 0, 0);
  return jpeg(canvas);
}

function jpeg(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not encode this page.')), 'image/jpeg', 0.95);
  });
}

export async function galleryPage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG or WebP image.');
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Unable to read this image.');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, image.width, image.height);
    context.drawImage(image, 0, 0);
    return await jpeg(canvas);
  } finally {
    image.close();
  }
}
