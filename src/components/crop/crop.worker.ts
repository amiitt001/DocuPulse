import cvModule from '@techstark/opencv-js';
import { correct, detect, type Pixels } from './processing';
import type { Adjustments } from './geometry';

self.onmessage = async ({ data }: MessageEvent<{ image: Pixels; edit?: Adjustments }>) => {
  try {
    const cv = await cvModule;
    if (!data.edit) {
      self.postMessage({ corners: detect(cv, data.image) });
    } else {
      const result = correct(cv, data.image, data.edit);
      self.postMessage({ result }, { transfer: [result.data.buffer] });
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Could not process this image.' });
  }
};
